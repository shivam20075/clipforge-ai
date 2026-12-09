"""Cuts, reframes, captions and encodes one clip with a single FFmpeg pass."""
import shutil
import subprocess
import tempfile
from pathlib import Path

from .. import config
from . import captions
from .highlights import key_indices
from .media import SAFE, MediaError

FPS = 30


def clip_words(words, start, end):
    return [{"i": i, "w": w["w"], "s": round(max(0, w["s"] - start), 3), "e": round(min(end, w["e"]) - start, 3)}
            for i, w in enumerate(words) if w["e"] > start + 0.05 and w["s"] < end - 0.05]


def zoom_moments(words, gap=4.0, limit=10):
    moments = []
    for line, _ in captions.timed_lines(words):
        for i in key_indices(line):
            at = line[i]["s"]
            if at > 0.8 and (not moments or at - moments[-1][0] >= gap):
                moments.append((at, at + 1.6))
    return moments[:limit]


def _pan(keys):
    expression = f"{keys[0][1]}"
    for (_, before), (at, after) in zip(keys, keys[1:]):
        expression += f"+({after - before:.4f})*clip((t-{at})/0.6,0,1)"
    return expression


def filter_graph(framing, options, style, moments, duration, width, height, music=False):
    mode = options["framing"] if options["framing"] != "auto" else framing["mode"]
    if mode == "track" and framing["mode"] != "track":
        mode = "center"
    head = f"[0:v]fps={FPS},setsar=1"
    if mode == "blur":
        graph = (f"{head},split[a][b];"
                 f"[a]scale={width // 4}:{height // 4}:force_original_aspect_ratio=increase,crop={width // 4}:{height // 4},"
                 f"boxblur=8:2,scale={width}:{height},eq=brightness=-0.1[bg];"
                 f"[b]scale={width}:{height}:force_original_aspect_ratio=decrease:force_divisible_by=2[fg];"
                 f"[bg][fg]overlay=(W-w)/2:(H-h)/2")
    elif mode == "track":
        graph = (f"{head},crop=w='min(iw,trunc(ih*9/32)*2)':h=ih:x='clip(iw*({_pan(framing['keys'])})-ow/2,0,iw-ow)':y=0,"
                 f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}")
    else:
        graph = f"{head},scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}"
    if options["zoom"] and moments:
        pulses = "+".join(f"clip((it-{a:.2f})/0.18,0,1)*clip(({b:.2f}-it)/0.35,0,1)" for a, b in moments)
        graph += (f",zoompan=z='1+0.09*min(1,{pulses})':x='iw/2-iw/zoom/2':y='ih*0.38-ih/zoom*0.38'"
                  f":d=1:s={width}x{height}:fps={FPS}")
    if style["preset"] == "cinema":
        graph += ",drawbox=x=0:y=0:w=iw:h=ih*0.08:color=black:t=fill,drawbox=x=0:y=ih*0.92:w=iw:h=ih*0.08:color=black:t=fill"
    graph += f",fade=t=in:st=0:d=0.25,fade=t=out:st={max(0, duration - 0.3):.2f}:d=0.3"
    if options["outro"]:
        graph += ",tpad=stop_duration=2:stop_mode=add:color=0x07060D"
    graph += ",ass=subs.ass:fontsdir=fonts,format=yuv420p[v]"

    chain, last = "[0:a]aresample=48000[sp]", "sp"
    if music:  # music sits under the voice and dips whenever someone speaks
        level = options["music_volume"] / 100
        chain += (f";[sp]asplit[s1][s2];[1:a]aresample=48000,volume={level}[m0];"
                  f"[m0][s1]sidechaincompress=threshold=0.04:ratio=10:attack=15:release=500[md];"
                  f"[s2][md]amix=inputs=2:duration=first:normalize=0[mx]")
        last = "mx"
    audio = chain + f";[{last}]anull"
    if options["normalize"]:
        audio += ",loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000"
    audio += f",afade=t=in:d=0.15,afade=t=out:st={max(0, duration - 0.3):.2f}:d=0.3"
    if options["outro"]:
        audio += ",apad=pad_dur=2"
    return f"{graph};{audio}[a]"


def render(source: Path, target: Path, start, end, words, framing, style, options, on_progress=lambda p: None, music: Path | None = None):
    duration = end - start
    total = duration + (2 if options["outro"] else 0)
    width, height = (1080, 1920) if options["resolution"] == 1080 else (720, 1280)
    local = clip_words(words, start, end)
    captioned = local if options["captions"] else []
    target.parent.mkdir(parents=True, exist_ok=True)
    # Run inside a temp folder so the filter string needs no OS-specific path escaping.
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        shutil.copytree(config.FONTS, work / "fonts")
        (work / "subs.ass").write_text(captions.build(captioned, style, duration, options["intro"], options["outro"]), "utf-8")
        graph = filter_graph(framing, options, style, zoom_moments(local), duration, width, height, music is not None)
        extra = []
        if music is not None:
            shutil.copy(music, work / "music.bin")
            extra = ["-stream_loop", "-1", *SAFE, "-i", "music.bin"]
        command = ["ffmpeg", "-y", "-v", "error", "-nostats", "-progress", "pipe:1", *SAFE,
                   "-ss", f"{start:.3f}", "-t", f"{duration:.3f}", "-i", str(source.resolve()), *extra,
                   "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-threads", config.FFMPEG_THREADS,
                   "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "output.mp4"]
        with (work / "errors.log").open("w") as errors:
            process = subprocess.Popen(command, cwd=work, stdout=subprocess.PIPE, stderr=errors, text=True)
            for line in process.stdout:
                key, _, value = line.strip().partition("=")
                if key == "out_time_us" and value.isdigit():
                    on_progress(min(0.99, int(value) / 1e6 / total))
            process.wait()
        if process.returncode != 0:
            print((work / "errors.log").read_text()[-3000:])
            raise MediaError("Rendering failed. Details are in the server console.")
        shutil.move(work / "output.mp4", target)
