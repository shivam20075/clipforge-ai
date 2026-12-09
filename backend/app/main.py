import json
import re
import shutil
import time
from contextlib import asynccontextmanager

from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.middleware import Middleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from . import auth, config, db, worker
from .services import captions, media, reframe, render, transcribe, youtube

BUSY = ("queued", "rendering")


def fail(message, status=400):
    raise HTTPException(status, message)


def current_user(request: Request):
    return auth.user_for(request.cookies.get(auth.COOKIE)) or fail("Please log in.", 401)


async def body(request: Request) -> dict:
    try:
        data = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        fail("Invalid request.")
    return data if isinstance(data, dict) else fail("Invalid request.")


def number(value, default, low, high):
    try:
        return int(min(high, max(low, float(value))))
    except (TypeError, ValueError, OverflowError):
        return default


def clip_options(raw: dict, base: dict | None = None) -> dict:
    result = {"resolution": 720, "framing": "auto", "zoom": True, "normalize": True, "captions": True, "intro": "", "outro": "",
              "music": False, "music_volume": 25, **(base or {})}
    if str(raw.get("resolution")) in ("720", "1080"):
        result["resolution"] = int(raw["resolution"])
    if raw.get("framing") in ("auto", "track", "center", "blur"):
        result["framing"] = raw["framing"]
    for key in ("zoom", "normalize", "captions"):
        if isinstance(raw.get(key), bool):
            result[key] = raw[key]
    if "music_volume" in raw:
        result["music_volume"] = number(raw["music_volume"], 25, 2, 100)
    for key in ("intro", "outro"):
        if isinstance(raw.get(key), str):
            result[key] = raw[key].strip()[:60]
    return result


def language_code(value) -> str:
    return value if isinstance(value, str) and re.fullmatch(r"auto|[a-z]{2,3}", value) else "auto"


def model_name(value) -> str:
    return value if value in transcribe.MODELS else "base"


def public_user(user):
    return {"id": user["id"], "email": user["email"], "name": user["name"], "settings": user["settings"]}


def signed_in(user):
    response = JSONResponse(public_user(user))
    response.set_cookie(auth.COOKIE, auth.create_session(user["id"]), max_age=config.SESSION_DAYS * 86400,
                        httponly=True, samesite="strict", secure=config.SECURE_COOKIES)
    return response


def health(request):
    return JSONResponse({"ffmpeg": media.ffmpeg_available(), "whisper": transcribe.whisper_available(),
                         "youtube": youtube.available(), "faces": reframe.available(),
                         "scriptFont": captions.script_font(), "maxUploadMb": config.MAX_UPLOAD_MB, "signup": config.ALLOW_SIGNUP,
                         "presets": captions.PRESETS, "fonts": captions.FONTS})


_signups: dict[str, list[float]] = {}


async def register(request):
    if not config.ALLOW_SIGNUP:
        fail("Sign-ups are closed on this server.", 403)
    who = request.client.host if request.client else "unknown"
    recent = [t for t in _signups.get(who, []) if time.time() - t < 3600]
    if len(recent) >= 5:
        fail("Too many accounts created from this address. Try again later.", 429)
    _signups[who] = recent + [time.time()]
    data = await body(request)
    email = str(data.get("email", "")).strip().lower()
    name = str(data.get("name", "")).strip()[:60]
    password = str(data.get("password", ""))
    if not auth.EMAIL.match(email) or len(email) > 200:
        fail("Enter a valid email address.")
    if not name:
        fail("Enter your name.")
    if not 8 <= len(password) <= 200:
        fail("Use a password of at least 8 characters.")
    if db.one("SELECT id FROM users WHERE email = ?", email):
        fail("An account with this email already exists.", 409)
    hashed = await run_in_threadpool(auth.hash_password, password)
    user_id = db.insert("users", email=email, name=name, password_hash=hashed, settings={}, created=db.now())
    return signed_in(db.one("SELECT * FROM users WHERE id = ?", user_id))


async def login(request):
    data = await body(request)
    email = str(data.get("email", "")).strip().lower()
    if auth.throttled(email):
        fail("Too many attempts. Wait a few minutes.", 429)
    user = db.one("SELECT * FROM users WHERE email = ?", email)
    password = str(data.get("password", ""))[:200]
    if not user or not await run_in_threadpool(auth.verify_password, password, user["password_hash"]):
        auth.record_failure(email)
        fail("Email or password is incorrect.", 401)
    return signed_in(user)


def logout(request):
    auth.end_session(request.cookies.get(auth.COOKIE))
    response = JSONResponse({"ok": True})
    response.delete_cookie(auth.COOKIE)
    return response


def me(request):
    return JSONResponse(public_user(current_user(request)))


async def update_me(request):
    user = current_user(request)
    data = await body(request)
    changes = {}
    if "name" in data:
        changes["name"] = str(data["name"]).strip()[:60] or fail("Enter your name.")
    if isinstance(data.get("settings"), dict):
        s = data["settings"]
        changes["settings"] = {"style": captions.normalise_style({"preset": s.get("style")})["preset"],
                               "min_len": number(s.get("min_len"), 20, 5, 120), "max_len": number(s.get("max_len"), 60, 10, 180),
                               "resolution": 1080 if str(s.get("resolution")) == "1080" else 720,
                               "language": language_code(s.get("language")), "model": model_name(s.get("model"))}
    if data.get("new_password"):
        if not await run_in_threadpool(auth.verify_password, str(data.get("password", "")), user["password_hash"]):
            fail("Current password is incorrect.")
        if not 8 <= len(str(data["new_password"])) <= 200:
            fail("Use a password of at least 8 characters.")
        changes["password_hash"] = await run_in_threadpool(auth.hash_password, str(data["new_password"]))
    if changes:
        db.update("users", user["id"], **changes)
    if "password_hash" in changes:
        db.run("DELETE FROM sessions WHERE user_id = ?", user["id"])
        return signed_in(db.one("SELECT * FROM users WHERE id = ?", user["id"]))
    return JSONResponse(public_user(db.one("SELECT * FROM users WHERE id = ?", user["id"])))


def public_clip(clip):
    return {k: v for k, v in clip.items() if k != "file"} | {"exported": bool(clip["file"])}


def public_project(project, clips=None):
    hidden = ("words", "source_file", "subtitle_file", "user_id", "reel_file")
    result = {k: v for k, v in project.items() if k not in hidden}
    result["hasSource"] = bool(project["source_file"])
    result["reelReady"] = bool(project["reel_file"])
    if clips is not None:
        result["clips"] = [public_clip(c) for c in clips]
    return result


def own_project(request):
    user = current_user(request)
    return db.one("SELECT * FROM projects WHERE id = ? AND user_id = ?", request.path_params["id"], user["id"]) or fail("Project not found.", 404)


def own_clip(request):
    user = current_user(request)
    clip = db.one("SELECT c.* FROM clips c JOIN projects p ON p.id = c.project_id WHERE c.id = ? AND p.user_id = ?",
                  request.path_params["id"], user["id"]) or fail("Clip not found.", 404)
    return clip, db.one("SELECT * FROM projects WHERE id = ?", clip["project_id"])


def list_projects(request):
    user = current_user(request)
    rows = db.many("SELECT p.*, (SELECT COUNT(*) FROM clips c WHERE c.project_id = p.id) AS clip_count, "
                   "(SELECT c.id FROM clips c WHERE c.project_id = p.id AND c.file IS NOT NULL ORDER BY c.score DESC LIMIT 1) AS thumb_clip, "
                   "(SELECT c.version FROM clips c WHERE c.project_id = p.id AND c.file IS NOT NULL ORDER BY c.score DESC LIMIT 1) AS thumb_version "
                   "FROM projects p WHERE user_id = ? ORDER BY id DESC", user["id"])
    return JSONResponse([public_project(r) for r in rows])


def gallery(request):
    user = current_user(request)
    rows = db.many("SELECT c.*, p.title AS project_title FROM clips c JOIN projects p ON p.id = c.project_id "
                   "WHERE p.user_id = ? AND c.file IS NOT NULL ORDER BY c.id DESC LIMIT 12", user["id"])
    return JSONResponse([public_clip(r) for r in rows])


def save_upload(upload, target, limit):
    size = 0
    with target.open("wb") as out:
        while chunk := upload.file.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                fail("That file is too large.", 413)
            out.write(chunk)
    if size == 0:
        fail("That file is empty.")


async def create_project(request):
    user = current_user(request)
    limit = config.MAX_UPLOAD_MB * 1024 * 1024
    if number(request.headers.get("content-length"), 0, 0, 10**13) > limit + 3 * 1024 * 1024:
        fail(f"Uploads are limited to {config.MAX_UPLOAD_MB} MB.", 413)
    async with request.form(max_files=2, max_fields=20) as form:
        if form.get("authorized") != "true":
            fail("Confirm that you own this video or are authorised to process it.")
        upload, subtitles = form.get("file"), form.get("subtitles")
        upload = upload if getattr(upload, "filename", None) else None
        subtitles = subtitles if getattr(subtitles, "filename", None) else None
        url = str(form.get("url") or "").strip()
        if bool(upload) == bool(url):
            fail("Provide either a video file or a YouTube link.")
        try:
            if url:
                url = youtube.canonical(url)
                if not youtube.available():
                    fail("YouTube import needs yt-dlp on the server. Upload the video file instead.")
        except media.MediaError as error:
            fail(str(error))
        if not subtitles and not transcribe.whisper_available():
            fail("Speech-to-text is not installed, so add an SRT or VTT subtitle file (or install faster-whisper).")
        low = number(form.get("min_len"), 20, 5, 120)
        high = max(low + 5, number(form.get("max_len"), 60, 10, 180))
        try:
            style = json.loads(str(form.get("style") or "{}"))
        except json.JSONDecodeError:
            style = {}
        options = {"min_len": low, "max_len": high, "count": number(form.get("count"), 3, 1, 8),
                   "language": language_code(form.get("language")), "model": model_name(form.get("model")),
                   "style": captions.normalise_style(style),
                   "clip": clip_options({"resolution": form.get("resolution")})}
        title = str(form.get("title") or "").strip()[:120]
        if not title:
            title = re.sub(r"\.\w+$", "", upload.filename)[:120] if upload else "YouTube video"
        project_id = db.insert("projects", user_id=user["id"], title=title, source_type="upload" if upload else "youtube",
                               source_url=url or None, status="uploading", options=options, created=db.now())
        folder = config.project_dir(project_id)
        try:
            changes = {"status": "queued", "stage": "Waiting to start"}
            if subtitles:
                await run_in_threadpool(save_upload, subtitles, folder / "subtitles.txt", 2 * 1024 * 1024)
                transcribe.parse_subtitles((folder / "subtitles.txt").read_text("utf-8", errors="replace"))
                changes["subtitle_file"] = "subtitles.txt"
            if upload:
                await run_in_threadpool(save_upload, upload, folder / "source.video", limit)
                await run_in_threadpool(media.probe, folder / "source.video")
                changes["source_file"] = "source.video"
            db.update("projects", project_id, **changes)
        except Exception as error:
            db.run("DELETE FROM projects WHERE id = ?", project_id)
            shutil.rmtree(folder, ignore_errors=True)
            if isinstance(error, media.MediaError):
                fail(str(error))
            raise
    worker.submit("project", project_id)
    return JSONResponse({"id": project_id}, status_code=201)


def get_project(request):
    project = own_project(request)
    clips = db.many("SELECT * FROM clips WHERE project_id = ? ORDER BY score DESC", project["id"])
    return JSONResponse(public_project(project, clips))


def delete_project(request):
    project = own_project(request)
    busy = db.one("SELECT 1 AS x FROM clips WHERE project_id = ? AND status = 'rendering'", project["id"])
    if project["status"] == "processing" or project["reel_status"] == "rendering" or busy:
        fail("Wait for processing to finish before deleting.", 409)
    db.run("DELETE FROM projects WHERE id = ?", project["id"])
    shutil.rmtree(config.project_dir(project["id"]), ignore_errors=True)
    return JSONResponse({"ok": True})


async def retry_project(request):
    project = own_project(request)
    if project["status"] != "failed":
        fail("Only a failed project can be retried.", 409)
    changes = {"status": "queued", "error": None, "stage": "Waiting to start", "progress": 0}
    async with request.form(max_files=1) as form:
        subtitles = form.get("subtitles")
        if getattr(subtitles, "filename", None):
            target = config.project_dir(project["id"]) / "subtitles.txt"
            await run_in_threadpool(save_upload, subtitles, target, 2 * 1024 * 1024)
            changes["subtitle_file"] = "subtitles.txt"
    db.update("projects", project["id"], **changes)
    worker.submit("project", project["id"])
    return JSONResponse({"ok": True})


def project_source(request):
    project = own_project(request)
    if not project["source_file"]:
        fail("The video is not available yet.", 404)
    path = config.project_dir(project["id"]) / project["source_file"]
    kind = "video/webm" if media.sniff_container(path) == "mkv" else "video/mp4"
    return FileResponse(path, media_type=kind)


def get_clip(request):
    clip, project = own_clip(request)
    words = render.clip_words(project["words"], clip["start"], clip["end"])
    lines = [{"words": line, "end": end, "keys": sorted(captions.key_indices(line))} for line, end in captions.timed_lines(words)]
    return JSONResponse(public_clip(clip) | {"lines": lines, "zooms": render.zoom_moments(words),
                                             "project": public_project(project)})


async def update_clip(request):
    clip, project = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is exporting. Wait for it to finish.", 409)
    data = await body(request)
    changes = {}
    if "title" in data:
        changes["title"] = str(data["title"]).strip()[:70] or fail("Enter a title.")
    if "start" in data or "end" in data:
        try:
            start, end = float(data.get("start", clip["start"])), float(data.get("end", clip["end"]))
        except (TypeError, ValueError):
            fail("Start and end must be numbers.")
        if not (0 <= start < end <= project["duration"] + 0.05 and 3 <= end - start <= 180):
            fail("Clips must be 3 to 180 seconds long and inside the video.")
        if (round(start, 3), round(end, 3)) != (clip["start"], clip["end"]):
            changes.update(start=round(start, 3), end=round(end, 3), framing=None)
    if isinstance(data.get("style"), dict):
        changes["style"] = captions.normalise_style(data["style"])
    if isinstance(data.get("options"), dict):
        changes["options"] = clip_options(data["options"], clip["options"])
    if changes:
        db.update("clips", clip["id"], status="draft", error=None, **changes)
    return JSONResponse({"ok": True})


def export_clip(request):
    clip, _ = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is already exporting.", 409)
    db.update("clips", clip["id"], status="queued", progress=0, error=None)
    worker.submit("clip", clip["id"])
    return JSONResponse({"ok": True}, status_code=202)


def clip_video(request):
    clip, project = own_clip(request)
    if not clip["file"]:
        fail("Export this clip first.", 404)
    name = (re.sub(r"[^\w -]", "", clip["title"]).strip() or "clip") + ".mp4"
    return FileResponse(config.project_dir(project["id"]) / clip["file"], media_type="video/mp4", filename=name,
                        content_disposition_type="attachment" if "download" in request.query_params else "inline")


async def upload_music(request):
    clip, project = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is exporting. Wait for it to finish.", 409)
    async with request.form(max_files=1, max_fields=2) as form:
        upload = form.get("file")
        if not getattr(upload, "filename", None):
            fail("Choose a music file.")
        target = config.project_dir(project["id"]) / f"music-{clip['id']}.bin"
        try:
            await run_in_threadpool(save_upload, upload, target, 30 * 1024 * 1024)
            await run_in_threadpool(media.probe_audio, target)
        except media.MediaError as error:
            target.unlink(missing_ok=True)
            fail(str(error))
        except HTTPException:
            target.unlink(missing_ok=True)
            raise
    db.update("clips", clip["id"], status="draft", options=clip_options({}, clip["options"] | {"music": True}))
    return JSONResponse({"ok": True})


def remove_music(request):
    clip, project = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is exporting. Wait for it to finish.", 409)
    (config.project_dir(project["id"]) / f"music-{clip['id']}.bin").unlink(missing_ok=True)
    db.update("clips", clip["id"], status="draft", options=clip["options"] | {"music": False})
    return JSONResponse({"ok": True})


async def make_reel(request):
    project = own_project(request)
    data = await body(request)
    ready = db.many("SELECT status FROM clips WHERE project_id = ? AND file IS NOT NULL AND status = 'ready'", project["id"])
    busy = db.one("SELECT 1 AS x FROM clips WHERE project_id = ? AND status IN ('queued','rendering')", project["id"])
    if len(ready) < 2:
        fail("Export at least two clips first.")
    if busy or project["reel_status"] in BUSY:
        fail("Wait for the current exports to finish.", 409)
    transition = data.get("transition") if data.get("transition") in ("fade", "slide", "none") else "fade"
    db.update("projects", project["id"], reel_status="queued", reel_progress=0, reel_error=None,
              options=project["options"] | {"transition": transition})
    worker.submit("reel", project["id"])
    return JSONResponse({"ok": True}, status_code=202)


def reel_video(request):
    project = own_project(request)
    if not project["reel_file"]:
        fail("Create the reel first.", 404)
    return FileResponse(config.project_dir(project["id"]) / project["reel_file"], media_type="video/mp4",
                        filename=re.sub(r"[^\w -]", "", project["title"]).strip() + " reel.mp4",
                        content_disposition_type="attachment" if "download" in request.query_params else "inline")


async def edit_transcript(request):
    clip, project = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is exporting. Wait for it to finish.", 409)
    edits = (await body(request)).get("edits")
    if not isinstance(edits, dict) or len(edits) > 800:
        fail("Invalid request.")
    words = project["words"]
    inside = {w["i"] for w in render.clip_words(words, clip["start"], clip["end"])}
    for key, text in edits.items():
        text = str(text).strip()
        if not str(key).isdigit() or int(key) not in inside:
            fail("That word is not part of this clip.")
        if not text or len(text) > 40 or re.search(r"\s", text):
            fail("Each word must be 1 to 40 characters with no spaces.")
        words[int(key)]["w"] = text
    db.update("projects", project["id"], words=words)
    db.update("clips", clip["id"], status="draft", error=None)
    return JSONResponse({"ok": True})


def delete_clip(request):
    clip, project = own_clip(request)
    if clip["status"] in BUSY:
        fail("This clip is exporting. Wait for it to finish.", 409)
    folder = config.project_dir(project["id"])
    if clip["file"]:
        (folder / clip["file"]).unlink(missing_ok=True)
        (folder / clip["file"]).with_suffix(".jpg").unlink(missing_ok=True)
    (folder / f"music-{clip['id']}.bin").unlink(missing_ok=True)
    db.run("DELETE FROM clips WHERE id = ?", clip["id"])
    return JSONResponse({"ok": True})


def clip_thumb(request):
    clip, project = own_clip(request)
    path = config.project_dir(project["id"]) / clip["file"] if clip["file"] else None
    if not path or not path.with_suffix(".jpg").exists():
        fail("No thumbnail.", 404)
    return FileResponse(path.with_suffix(".jpg"), media_type="image/jpeg")


def more_clips(request):
    project = own_project(request)
    if project["status"] != "ready" or not project["source_file"]:
        fail("Wait for the project to finish first.", 409)
    if db.one("SELECT 1 AS x FROM clips WHERE project_id = ? AND status IN ('queued','rendering')", project["id"]):
        fail("Wait for the current exports to finish.", 409)
    db.update("projects", project["id"], status="queued", stage="Waiting to start", progress=0)
    worker.submit("more", project["id"])
    return JSONResponse({"ok": True}, status_code=202)


def list_templates(request):
    user = current_user(request)
    return JSONResponse(db.many("SELECT id, name, style FROM templates WHERE user_id = ? ORDER BY id DESC", user["id"]))


async def create_template(request):
    user = current_user(request)
    data = await body(request)
    name = str(data.get("name", "")).strip()[:40] or fail("Name your template.")
    db.insert("templates", user_id=user["id"], name=name, style=captions.normalise_style(data.get("style")), created=db.now())
    return JSONResponse({"ok": True}, status_code=201)


def delete_template(request):
    user = current_user(request)
    db.run("DELETE FROM templates WHERE id = ? AND user_id = ?", request.path_params["id"], user["id"])
    return JSONResponse({"ok": True})


class RequireHeader(BaseHTTPMiddleware):
    """Blocks cross-site form posts: browsers will not add this header cross-origin without permission."""
    async def dispatch(self, request, call_next):
        if request.method not in ("GET", "HEAD") and request.headers.get("x-clipforge") != "1":
            return JSONResponse({"error": "Request blocked."}, status_code=403)
        return await call_next(request)


CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; "
       "connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers.setdefault("Content-Security-Policy", CSP)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        response.headers.setdefault("X-Frame-Options", "DENY")
        if config.SECURE_COOKIES:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        return response


def http_error(request, error):
    return JSONResponse({"error": error.detail}, status_code=error.status_code)


@asynccontextmanager
async def lifespan(app):
    db.init()
    worker.start()
    yield


routes = [
    Route("/api/health", health),
    Route("/api/auth/register", register, methods=["POST"]),
    Route("/api/auth/login", login, methods=["POST"]),
    Route("/api/auth/logout", logout, methods=["POST"]),
    Route("/api/me", me), Route("/api/me", update_me, methods=["PATCH"]),
    Route("/api/projects", list_projects), Route("/api/projects", create_project, methods=["POST"]),
    Route("/api/projects/{id:int}", get_project), Route("/api/projects/{id:int}", delete_project, methods=["DELETE"]),
    Route("/api/projects/{id:int}/retry", retry_project, methods=["POST"]),
    Route("/api/projects/{id:int}/source", project_source),
    Route("/api/projects/{id:int}/reel", make_reel, methods=["POST"]), Route("/api/projects/{id:int}/reel", reel_video),
    Route("/api/clips/{id:int}/music", upload_music, methods=["POST"]), Route("/api/clips/{id:int}/music", remove_music, methods=["DELETE"]),
    Route("/api/projects/{id:int}/more", more_clips, methods=["POST"]),
    Route("/api/clips/{id:int}/transcript", edit_transcript, methods=["PATCH"]),
    Route("/api/clips/{id:int}/thumb", clip_thumb),
    Route("/api/clips", gallery),
    Route("/api/clips/{id:int}", get_clip), Route("/api/clips/{id:int}", update_clip, methods=["PATCH"]), Route("/api/clips/{id:int}", delete_clip, methods=["DELETE"]),
    Route("/api/clips/{id:int}/export", export_clip, methods=["POST"]),
    Route("/api/clips/{id:int}/video", clip_video),
    Route("/api/templates", list_templates), Route("/api/templates", create_template, methods=["POST"]),
    Route("/api/templates/{id:int}", delete_template, methods=["DELETE"]),
]
if config.FRONTEND_DIST.exists():
    routes.append(Mount("/", StaticFiles(directory=config.FRONTEND_DIST, html=True)))

app = Starlette(routes=routes, lifespan=lifespan, exception_handlers={HTTPException: http_error},
                middleware=[Middleware(TrustedHostMiddleware, allowed_hosts=config.ALLOWED_HOSTS),
                            Middleware(SecurityHeaders), Middleware(RequireHeader)])
