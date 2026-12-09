import json
import shutil
import subprocess
from pathlib import Path


class MediaError(Exception):
    """A problem the user can act on. The message is shown in the interface."""


# Inputs may only be local files, never URLs referenced from inside a file.
SAFE = ["-protocol_whitelist", "file,pipe"]


def ffmpeg_available() -> bool:
    return bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))


def sniff_container(path: Path) -> str | None:
    head = path.open("rb").read(16)
    if head[4:8] in (b"ftyp", b"moov", b"mdat", b"wide"):
        return "mp4"
    if head[:4] == b"\x1a\x45\xdf\xa3":
        return "mkv"
    if head[:4] == b"RIFF" and head[8:12] == b"AVI ":
        return "avi"
    return None


def probe(path: Path) -> dict:
    if sniff_container(path) is None:
        raise MediaError("That file is not a supported video. Use MP4, MOV, MKV, WebM or AVI.")
    result = subprocess.run(["ffprobe", "-v", "error", *SAFE, "-show_format", "-show_streams", "-of", "json", str(path)],
                            capture_output=True, text=True, timeout=120)
    if result.returncode != 0:
        raise MediaError("The video could not be read. The file may be damaged.")
    info = json.loads(result.stdout)
    streams = info.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    if video is None:
        raise MediaError("The file has no video track.")
    if not any(s.get("codec_type") == "audio" for s in streams):
        raise MediaError("The video has no audio track, so there is no speech to analyse.")
    width, height = int(video["width"]), int(video["height"])
    rotation = next((d.get("rotation", 0) for d in video.get("side_data_list", []) if "rotation" in d), 0)
    if abs(int(rotation)) % 180 == 90:
        width, height = height, width
    duration = float(info.get("format", {}).get("duration") or video.get("duration") or 0)
    if duration <= 0:
        raise MediaError("The video length could not be determined.")
    return {"width": width, "height": height, "duration": duration}


def extract_audio(source: Path, target: Path):
    result = subprocess.run(["ffmpeg", "-y", "-v", "error", *SAFE, "-i", str(source), "-vn", "-ac", "1", "-ar", "16000", str(target)],
                            capture_output=True, text=True)
    if result.returncode != 0:
        raise MediaError("Audio extraction failed.")


AUDIO_MAGIC = (b"ID3", b"RIFF", b"OggS", b"fLaC")


def probe_audio(path: Path) -> float:
    head = path.open("rb").read(12)
    if not (head.startswith(AUDIO_MAGIC) or head[4:8] == b"ftyp" or (head[0] == 0xFF and head[1] & 0xE0 == 0xE0)):
        raise MediaError("Music must be an MP3, WAV, M4A, OGG or FLAC file.")
    result = subprocess.run(["ffprobe", "-v", "error", *SAFE, "-show_entries", "format=duration:stream=codec_type", "-of", "json", str(path)],
                            capture_output=True, text=True, timeout=60)
    try:
        info = json.loads(result.stdout)
        duration = float(info["format"]["duration"])
    except (ValueError, KeyError, json.JSONDecodeError):
        raise MediaError("The music file could not be read.")
    if not any(s.get("codec_type") == "audio" for s in info.get("streams", [])) or duration < 1:
        raise MediaError("The file has no usable audio.")
    return duration


def thumbnail(video: Path, target: Path):
    """Best effort. A missing thumbnail never fails an export."""
    try:
        subprocess.run(["ffmpeg", "-y", "-v", "error", *SAFE, "-ss", "1", "-i", str(video), "-frames:v", "1",
                        "-vf", "scale=360:-2", str(target)], capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        pass
