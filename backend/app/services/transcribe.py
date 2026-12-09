"""Produces word timings: [{"w": str, "s": seconds, "e": seconds}]."""
import importlib.util
import re
import wave
from pathlib import Path

import numpy as np

from .. import config
from .media import MediaError

TIME = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})")


def whisper_available() -> bool:
    return importlib.util.find_spec("faster_whisper") is not None


def _seconds(match) -> float:
    h, m, s, ms = match.groups()
    return int(h or 0) * 3600 + int(m) * 60 + int(s) + int(ms.ljust(3, "0")) / 1000


def parse_subtitles(text: str) -> list[dict]:
    """Reads SRT or WebVTT. Word times are estimated from word length within each cue."""
    words = []
    for block in re.split(r"\n\s*\n", text.replace("\r", "").lstrip("﻿")):
        lines = block.strip().split("\n")
        at = next((i for i, line in enumerate(lines) if "-->" in line), None)
        if at is None:
            continue
        times = list(TIME.finditer(lines[at]))
        if len(times) < 2:
            continue
        start, end = _seconds(times[0]), _seconds(times[1])
        body = re.sub(r"<[^>]*>|\{[^}]*\}", "", " ".join(lines[at + 1:]))
        tokens = body.split()
        if not tokens or end <= start:
            continue
        total = sum(len(t) + 1 for t in tokens)
        cursor = start
        for token in tokens:
            span = (end - start) * (len(token) + 1) / total
            words.append({"w": token, "s": round(cursor, 3), "e": round(cursor + span, 3)})
            cursor += span
    if not words:
        raise MediaError("No timed text was found in the subtitle file. Upload a valid SRT or VTT file.")
    return sorted(words, key=lambda w: w["s"])


def load_wav(path: Path) -> np.ndarray:
    """Reads the 16 kHz mono WAV made by FFmpeg. This avoids faster-whisper's own
    decoder (the `av` package), whose version often mismatches on Windows."""
    with wave.open(str(path), "rb") as handle:
        frames = handle.readframes(handle.getnframes())
    return np.frombuffer(frames, np.int16).astype(np.float32) / 32768.0


MODELS = ("tiny", "base", "small", "medium")
_loaded: dict = {}


def run_whisper(audio: Path, on_progress=lambda p: None, language: str | None = None, model_name: str | None = None) -> list[dict]:
    if not whisper_available():
        raise MediaError("Speech-to-text is not installed. Run: pip install faster-whisper. "
                         "Or retry with an SRT or VTT subtitle file.")
    from faster_whisper import WhisperModel

    name = model_name if model_name in MODELS else config.WHISPER_MODEL
    if name not in _loaded:
        _loaded.clear()  # keep one model in memory
        _loaded[name] = WhisperModel(name, device="cpu", compute_type="int8")
    segments, info = _loaded[name].transcribe(load_wav(audio), word_timestamps=True, vad_filter=True,
                                              language=language if language and language != "auto" else None)
    words = []
    for segment in segments:
        for word in segment.words or []:
            if word.word.strip():
                words.append({"w": word.word.strip(), "s": round(word.start, 3), "e": round(word.end, 3)})
        on_progress(min(1.0, segment.end / max(info.duration, 1)))
    if not words:
        raise MediaError("No speech was detected in this video.")
    return words
