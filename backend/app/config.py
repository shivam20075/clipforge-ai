import os
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
ASSETS = BACKEND / "app" / "assets"
FONTS = ASSETS / "fonts"
FRONTEND_DIST = BACKEND.parent / "frontend" / "dist"
DATA = Path(os.getenv("CLIPFORGE_DATA", BACKEND / "data")).resolve()

MAX_UPLOAD_MB = int(os.getenv("CLIPFORGE_MAX_UPLOAD_MB", "1024"))
MAX_DURATION_S = int(os.getenv("CLIPFORGE_MAX_DURATION_S", str(3 * 3600)))
FFMPEG_THREADS = os.getenv("CLIPFORGE_FFMPEG_THREADS", "2")
WHISPER_MODEL = os.getenv("CLIPFORGE_WHISPER_MODEL", "base")
SESSION_DAYS = 14


def project_dir(project_id: int) -> Path:
    path = DATA / "projects" / str(project_id)
    path.mkdir(parents=True, exist_ok=True)
    return path

# Hosting options (all optional; the defaults suit running on your own computer).
HOST = os.getenv("CLIPFORGE_HOST", "127.0.0.1")
ALLOWED_HOSTS = [h.strip() for h in os.getenv("CLIPFORGE_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()] + ["testserver"]
SECURE_COOKIES = os.getenv("CLIPFORGE_SECURE_COOKIES") == "1"
ALLOW_SIGNUP = os.getenv("CLIPFORGE_ALLOW_SIGNUP", "1") != "0"
RETENTION_DAYS = int(os.getenv("CLIPFORGE_RETENTION_DAYS", "0"))  # 0 keeps projects forever
