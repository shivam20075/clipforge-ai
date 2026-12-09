import importlib.util
import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from .. import config
from .media import MediaError

HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}


def available() -> bool:
    return importlib.util.find_spec("yt_dlp") is not None


def canonical(text: str) -> str:
    """Returns a clean watch URL, or raises. Only this rebuilt URL is ever fetched."""
    text = (text or "").strip()
    url = urlparse(text if re.match(r"(?i)^https?://", text) else f"https://{text}")
    host, parts = (url.hostname or "").lower(), [p for p in url.path.split("/") if p]
    video = None
    if host == "youtu.be" and parts:
        video = parts[0]
    elif host in HOSTS and parts:
        if parts[0] == "watch":
            video = parse_qs(url.query).get("v", [None])[0]
        elif parts[0] in ("shorts", "live", "embed") and len(parts) > 1:
            video = parts[1]
    if not video or not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
        raise MediaError("Use a link to a single YouTube video.")
    return f"https://www.youtube.com/watch?v={video}"


def download(url: str, folder: Path, on_progress=lambda p: None) -> tuple[Path, str]:
    if not available():
        raise MediaError("YouTube import needs yt-dlp (pip install yt-dlp). You can upload the video file instead.")
    import yt_dlp

    def hook(status):
        total = status.get("total_bytes") or status.get("total_bytes_estimate")
        if status.get("status") == "downloading" and total:
            on_progress(min(1.0, status.get("downloaded_bytes", 0) / total))

    def too_long(info, *, incomplete):
        if (info.get("duration") or 0) > config.MAX_DURATION_S:
            return "Video is too long"

    options = {"format": "bv*[height<=1080]+ba/b[height<=1080]", "merge_output_format": "mp4", "noplaylist": True,
               "outtmpl": str(folder / "source.%(ext)s"), "quiet": True, "progress_hooks": [hook],
               "match_filter": too_long, "max_filesize": config.MAX_UPLOAD_MB * 1024 * 1024}
    try:
        with yt_dlp.YoutubeDL(options) as client:
            info = client.extract_info(canonical(url), download=True)
    except Exception as error:
        raise MediaError(f"YouTube download failed: {str(error)[:200]}") from error
    found = next((p for p in folder.glob("source.*") if p.suffix in (".mp4", ".mkv", ".webm")), None)
    if not found:
        raise MediaError("YouTube did not return a downloadable video within the limits.")
    return found, info.get("title") or "YouTube video"
