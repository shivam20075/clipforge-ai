"""Joins exported clips into one video, with an optional transition between them."""
import json
import subprocess
from pathlib import Path

from .media import SAFE, MediaError

FPS = 30
TRANSITIONS = {"fade": "fade", "slide": "slideleft"}


def _info(path: Path):
    result = subprocess.run(["ffprobe", "-v", "error", *SAFE, "-show_entries", "stream=width,height,codec_type",
                             "-show_entries", "format=duration", "-of", "json", str(path)], capture_output=True, text=True)
    if result.returncode != 0:
        raise MediaError("One of the exported clips could not be read. Export it again.")
    data = json.loads(result.stdout)
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    return int(video["width"]), int(video["height"]), float(data["format"]["duration"])


def plan(durations: list[float], transition: str):
    """Returns (overlap seconds, total seconds, video offsets)."""
    if transition not in TRANSITIONS or len(durations) < 2:
        return 0.0, sum(durations), []
    overlap = round(min(0.5, min(durations) / 3), 3)
    offsets, covered = [], durations[0]
    for length in durations[1:]:
        offsets.append(round(covered - overlap, 3))
        covered += length - overlap
    return overlap, covered, offsets


def build(files: list[Path], target: Path, transition: str, on_progress=lambda p: None):
    infos = [_info(f) for f in files]
    width, height = infos[0][0], infos[0][1]
    durations = [i[2] for i in infos]
    overlap, total, offsets = plan(durations, transition)
    parts = []
    for n in range(len(files)):
        parts.append(f"[{n}:v]fps={FPS},scale={width}:{height}:force_original_aspect_ratio=decrease,"
                     f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v{n}]")
        parts.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo[a{n}]")
    if overlap == 0:
        parts.append("".join(f"[v{n}][a{n}]" for n in range(len(files))) + f"concat=n={len(files)}:v=1:a=1[v][a]")
    else:
        effect, video, audio = TRANSITIONS[transition], "v0", "a0"
        for n in range(1, len(files)):
            last = n == len(files) - 1
            parts.append(f"[{video}][v{n}]xfade=transition={effect}:duration={overlap}:offset={offsets[n - 1]}[{'v' if last else f'x{n}'}]")
            parts.append(f"[{audio}][a{n}]acrossfade=d={overlap}[{'a' if last else f'y{n}'}]")
            video, audio = f"x{n}", f"y{n}"
    command = ["ffmpeg", "-y", "-v", "error", "-nostats", "-progress", "pipe:1"]
    for f in files:
        command += [*SAFE, "-i", str(f.resolve())]
    command += ["-filter_complex", ";".join(parts), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast",
                "-crf", "21", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(target)]
    target.parent.mkdir(parents=True, exist_ok=True)
    log = target.with_suffix(".log")
    with log.open("w") as errors:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=errors, text=True)
        for line in process.stdout:
            key, _, value = line.strip().partition("=")
            if key == "out_time_us" and value.isdigit():
                on_progress(min(0.99, int(value) / 1e6 / max(total, 1)))
        process.wait()
    if process.returncode != 0:
        print(log.read_text()[-3000:])
        target.unlink(missing_ok=True)
        raise MediaError("Joining the clips failed. Details are in the server console.")
    log.unlink(missing_ok=True)
