"""One background thread runs one job at a time to keep memory use low."""
import queue
import threading
import traceback

from . import config, db
from .services import highlights, media, reel, reframe, render, transcribe, youtube

jobs: queue.Queue = queue.Queue()


def start():
    # Work interrupted by a restart cannot resume, so say so.
    # A project that already has clips was only adding more: keep what it has.
    db.run("UPDATE projects SET status='ready', stage='Interrupted' WHERE status IN ('queued','processing') "
           "AND EXISTS (SELECT 1 FROM clips WHERE clips.project_id = projects.id)")
    db.run("UPDATE projects SET status='failed', error='Processing was interrupted. Press Retry.' WHERE status IN ('queued','processing')")
    db.run("UPDATE projects SET reel_status='failed', reel_error='Joining was interrupted. Try again.' WHERE reel_status IN ('queued','rendering')")
    db.run("UPDATE clips SET status='failed', error='Export was interrupted. Export again.' WHERE status IN ('queued','rendering')")
    threading.Thread(target=_loop, daemon=True).start()
    if config.RETENTION_DAYS > 0:
        threading.Thread(target=_cleanup_loop, daemon=True).start()


def submit(kind: str, item_id: int):
    jobs.put((kind, item_id))


def _loop():
    while True:
        kind, item_id = jobs.get()
        table = "clips" if kind == "clip" else "projects"
        fields = ("reel_status", "reel_error") if kind == "reel" else ("status", "error")
        try:
            {"project": process_project, "clip": export_clip, "reel": make_reel, "more": add_clips}[kind](item_id)
        except media.MediaError as error:
            db.update(table, item_id, **{fields[0]: "failed", fields[1]: str(error)})
        except Exception:
            traceback.print_exc()
            db.update(table, item_id, **{fields[0]: "failed", fields[1]: "Something went wrong. Details are in the server console."})
        finally:
            jobs.task_done()


def process_project(project_id: int):
    project = db.one("SELECT * FROM projects WHERE id = ?", project_id)
    if not project:
        return

    def stage(name, progress):
        db.update("projects", project_id, status="processing", stage=name, progress=round(progress, 3))

    folder = config.project_dir(project_id)
    options = project["options"]
    stage("Preparing video", 0.03)
    if not project["source_file"]:
        stage("Downloading from YouTube", 0.05)
        path, title = youtube.download(project["source_url"], folder, lambda p: stage("Downloading from YouTube", 0.05 + p * 0.15))
        project["source_file"] = path.name
        db.update("projects", project_id, source_file=path.name, title=title[:120])
    source = folder / project["source_file"]
    info = media.probe(source)
    if info["duration"] > config.MAX_DURATION_S:
        raise media.MediaError(f"The video is longer than {config.MAX_DURATION_S // 60} minutes.")
    db.update("projects", project_id, duration=info["duration"])

    if project["subtitle_file"]:
        stage("Reading subtitles", 0.3)
        words = transcribe.parse_subtitles((folder / project["subtitle_file"]).read_text("utf-8", errors="replace"))
    else:
        stage("Extracting audio", 0.22)
        audio = folder / "audio.wav"
        media.extract_audio(source, audio)
        stage("Transcribing speech", 0.25)
        try:
            words = transcribe.run_whisper(audio, lambda p: stage("Transcribing speech", 0.25 + p * 0.4),
                                           options.get("language"), options.get("model"))
        finally:
            audio.unlink(missing_ok=True)
    words = [w for w in words if w["s"] < info["duration"]]
    if not words:
        raise media.MediaError("The subtitle times fall outside the video.")
    db.update("projects", project_id, words=words)

    stage("Finding the best moments", 0.68)
    found = highlights.find(words, options["min_len"], options["max_len"], options["count"])
    db.run("DELETE FROM clips WHERE project_id = ?", project_id)
    ids = []
    for n, item in enumerate(found):
        stage("Framing speakers", 0.7 + 0.28 * n / len(found))
        item["end"] = min(item["end"], info["duration"])
        framing = reframe.analyse(source, item["start"], item["end"] - item["start"], info["width"], info["height"])
        ids.append(db.insert("clips", project_id=project_id, style=options["style"], options=options["clip"],
                             framing=framing, status="queued", **item))
    db.update("projects", project_id, status="ready", stage="Clips found", progress=1, error=None)
    for clip_id in ids:
        submit("clip", clip_id)


def export_clip(clip_id: int):
    clip = db.one("SELECT * FROM clips WHERE id = ?", clip_id)
    if not clip or clip["status"] != "queued":
        return
    project = db.one("SELECT * FROM projects WHERE id = ?", clip["project_id"])
    folder = config.project_dir(project["id"])
    source = folder / project["source_file"]
    db.update("clips", clip_id, status="rendering", progress=0, error=None)
    framing = clip["framing"]
    if framing is None:
        info = media.probe(source)
        framing = reframe.analyse(source, clip["start"], clip["end"] - clip["start"], info["width"], info["height"])
        db.update("clips", clip_id, framing=framing)
    version = clip["version"] + 1
    name = f"clip-{clip_id}-v{version}.mp4"
    music = folder / f"music-{clip_id}.bin"
    render.render(source, folder / name, clip["start"], clip["end"], project["words"], framing, clip["style"], clip["options"],
                  lambda p: db.update("clips", clip_id, progress=round(p, 3)),
                  music=music if clip["options"].get("music") and music.exists() else None)
    media.thumbnail(folder / name, (folder / name).with_suffix(".jpg"))
    if clip["file"]:
        (folder / clip["file"]).unlink(missing_ok=True)
        (folder / clip["file"]).with_suffix(".jpg").unlink(missing_ok=True)
    db.update("clips", clip_id, status="ready", progress=1, file=name, version=version)


def make_reel(project_id: int):
    project = db.one("SELECT * FROM projects WHERE id = ?", project_id)
    folder = config.project_dir(project_id)
    clips = db.many("SELECT * FROM clips WHERE project_id = ? AND file IS NOT NULL AND status = 'ready' ORDER BY start", project_id)
    files = [folder / c["file"] for c in clips if (folder / c["file"]).exists()]
    if len(files) < 2:
        raise media.MediaError("Export at least two clips first.")
    db.update("projects", project_id, reel_status="rendering", reel_progress=0, reel_error=None)
    version = project["reel_version"] + 1
    name = f"reel-v{version}.mp4"
    reel.build(files, folder / name, project["options"].get("transition", "fade"),
               lambda p: db.update("projects", project_id, reel_progress=round(p, 3)))
    if project["reel_file"]:
        (folder / project["reel_file"]).unlink(missing_ok=True)
    db.update("projects", project_id, reel_status="ready", reel_progress=1, reel_file=name, reel_version=version)


def add_clips(project_id: int):
    """Finds more moments that do not overlap the clips the project already has."""
    project = db.one("SELECT * FROM projects WHERE id = ?", project_id)
    folder = config.project_dir(project_id)
    source = folder / project["source_file"]
    options = project["options"]
    db.update("projects", project_id, status="processing", stage="Looking for more moments", progress=0.2, error=None)
    existing = db.many("SELECT start, end FROM clips WHERE project_id = ?", project_id)
    found = highlights.find(project["words"], options["min_len"], options["max_len"], options["count"],
                            avoid=[(c["start"], c["end"]) for c in existing])
    if not found:
        db.update("projects", project_id, status="ready", stage="No other good moments found", progress=1)
        return
    info = media.probe(source)
    ids = []
    for n, item in enumerate(found):
        db.update("projects", project_id, stage="Framing speakers", progress=round(0.3 + 0.65 * n / len(found), 3))
        item["end"] = min(item["end"], info["duration"])
        framing = reframe.analyse(source, item["start"], item["end"] - item["start"], info["width"], info["height"])
        ids.append(db.insert("clips", project_id=project_id, style=options["style"], options=options["clip"],
                             framing=framing, status="queued", **item))
    db.update("projects", project_id, status="ready", stage="Clips found", progress=1)
    for clip_id in ids:
        submit("clip", clip_id)


def cleanup(days: int) -> int:
    """Deletes finished projects older than `days`, with their files. Returns how many."""
    import shutil
    old = db.many("SELECT id FROM projects WHERE created < ? AND status IN ('ready','failed') AND reel_status NOT IN ('queued','rendering') "
                  "AND NOT EXISTS (SELECT 1 FROM clips WHERE clips.project_id = projects.id AND clips.status IN ('queued','rendering'))",
                  db.now() - days * 86400)
    for row in old:
        db.run("DELETE FROM projects WHERE id = ?", row["id"])
        shutil.rmtree(config.project_dir(row["id"]), ignore_errors=True)
    return len(old)


def _cleanup_loop():
    import time
    while True:
        try:
            cleanup(config.RETENTION_DAYS)
        except Exception:
            traceback.print_exc()
        time.sleep(6 * 3600)
