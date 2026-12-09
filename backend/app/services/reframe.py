"""Face-aware 9:16 framing. With several faces, the one whose mouth area moves
most is treated as the speaker. This is a visual heuristic, not audio matching."""
import subprocess
from pathlib import Path

import cv2
import numpy as np

from .. import config
from .media import SAFE

SAMPLE_FPS = 3


def _detector():
    options = []
    data = getattr(cv2, "data", None)
    if data is not None and getattr(data, "haarcascades", None):
        options.append(Path(data.haarcascades) / "haarcascade_frontalface_default.xml")
    options.append(config.ASSETS / "lbpcascade_frontalface_opencv.xml")
    if hasattr(cv2, "CascadeClassifier"):
        for path in options:
            if path.exists():
                detector = cv2.CascadeClassifier(str(path))
                if not detector.empty():
                    return detector
    return None


def available() -> bool:
    return _detector() is not None


def _frames(source: Path, start: float, duration: float, width: int, height: int):
    w = 640
    h = max(2, int(round(height * w / width / 2)) * 2)
    process = subprocess.Popen(
        ["ffmpeg", "-v", "error", *SAFE, "-ss", f"{start:.3f}", "-t", f"{duration:.3f}", "-i", str(source),
         "-vf", f"fps={SAMPLE_FPS},scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        stdout=subprocess.PIPE)
    try:
        while len(raw := process.stdout.read(w * h)) == w * h:
            yield np.frombuffer(raw, np.uint8).reshape(h, w)
    finally:
        process.stdout.close()
        process.wait()


def smooth_track(targets: list[float | None], threshold=0.09) -> list[list[float]]:
    """Turns per-sample face centres into a few camera moves, ignoring jitter."""
    known = [t for t in targets if t is not None]
    if not known:
        return [[0.0, 0.5]]
    current = known[0]
    keys, pending = [[0.0, round(current, 4)]], []
    for i, target in enumerate(targets):
        if target is None or abs(target - current) <= threshold:
            pending = []
            continue
        pending.append(target)
        if len(pending) >= 3:  # held for about a second
            current = float(np.median(pending))
            keys.append([round(max(0, i - 2) / SAMPLE_FPS, 3), round(current, 4)])
            pending = []
    return keys[:40]


def analyse(source: Path, start: float, duration: float, width: int, height: int) -> dict:
    if width / height <= 0.6:
        return {"mode": "fill", "keys": [[0, 0.5]], "coverage": None}
    detector = _detector()
    if detector is None:
        return {"mode": "center", "keys": [[0, 0.5]], "coverage": None}
    targets, previous = [], None
    for frame in _frames(source, start, duration, width, height):
        faces = detector.detectMultiScale(frame, scaleFactor=1.1, minNeighbors=5, minSize=(32, 32))
        best = None
        for x, y, w, h in faces:
            motion = 0.0
            if previous is not None:
                top = y + int(h * 0.6)
                motion = float(np.mean(cv2.absdiff(frame[top:y + h, x:x + w], previous[top:y + h, x:x + w])))
            weight = (w * h) ** 0.5 * (1 + motion / 8)
            if best is None or weight > best[0]:
                best = (weight, (x + w / 2) / frame.shape[1])
        targets.append(best[1] if best else None)
        previous = frame
    coverage = sum(t is not None for t in targets) / max(len(targets), 1)
    if coverage < 0.35:
        return {"mode": "blur", "keys": [[0, 0.5]], "coverage": round(coverage, 2)}
    return {"mode": "track", "keys": smooth_track(targets), "coverage": round(coverage, 2)}
