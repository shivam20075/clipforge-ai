"""Transcript-based highlight scoring. This is a transparent rule-based scorer
(English phrases), not a language model. Replace `score` to plug in a model."""
import re

# Hindi and Hinglish additions (Devanagari and romanised). Unreviewed by a native speaker: treat as a starting point.
HOOKS_HI = ("kaise", "kyun", "kyon", "raaz", "sach ", "sabse", "koi nahi", "kabhi nahi", "dhyan se", "suno",
            "क्या", "कैसे", "क्यों", "सच ", "राज़", "राज ", "सबसे", "कोई नहीं", "कभी नहीं", "ध्यान से", "सुनो")
LEARN_HI = ("seekh", "sikh", "tarika", "tips", "galti", "matlab", "example", "fayda", "सीख", "तरीका", "गलती", "मतलब", "उदाहरण", "फायदा", "क्योंकि")
EMOTION_HI = ("pyaar", "pyar", "dar ", "khushi", "gussa", "kamaal", "zabardast", "bahut accha", "bekar", "dukh",
              "प्यार", "डर", "खुशी", "गुस्सा", "कमाल", "ज़बरदस्त", "जबरदस्त", "बेकार", "दुख")
TALK_HI = ("lekin", "magar", "par ", "सच कहूं", "लेकिन", "मगर", "असल में", "asal mein")
ENDINGS_HI = ("isliye", "is liye", "yahi", "bas yahi", "iska matlab", "इसलिए", "यही", "बस यही", "इसका मतलब", "याद रखो", "yaad rakho")
HOOKS = ("how to", "why ", "what if", "the secret", "nobody", "here's", "here is", "the truth", "the biggest",
         "the first", "stop ", "never ", "imagine", "have you", "did you", "most people", "the reason", "let me tell")
LEARN = ("learn", "lesson", "tip", "step", "because", "example", "mistake", "strategy", "means", "how", "works")
EMOTION = ("love", "hate", "amazing", "crazy", "incredible", "terrible", "scared", "afraid", "cried", "excited",
           "shocked", "insane", "beautiful", "worst", "best", "unbelievable", "proud", "hurt")
TALK = ("but ", "however", "disagree", "actually", "the problem", "on the other hand", "i think", "versus")
ENDINGS = ("that's why", "that is why", "in the end", "so remember", "the point is", "bottom line", "that's it",
           "the lesson", "so the", "never forget", "that changed")
WEAK_STARTS = ("and ", "but ", "so ", "or ", "because ", "which ", "also ", "then ", "aur ", "lekin ", "toh ", "और ", "लेकिन ", "तो ")
STOP = set("the a an and or but so of to in on at is it i you we they he she that this these those was were be been "
           "are am for with as just like really very have has had do does did not no yes my your our their its from "
           "about when what which who how why if then than there here will would can could should".split())


def clean(word: str) -> str:
    return re.sub(r"[^\w'\u0900-\u097F]", "", word.lower())


def sentences(words: list[dict]) -> list[list[dict]]:
    result, current = [], []
    for i, word in enumerate(words):
        current.append(word)
        following = words[i + 1] if i + 1 < len(words) else None
        ended = re.search(r"[.!?…।][\"')]*$", word["w"])
        paused = following and following["s"] - word["e"] > 0.7
        too_long = word["e"] - current[0]["s"] > 12
        if following is None or ended or paused or too_long:
            result.append(current)
            current = []
    return result


def _text(items):
    return " ".join(w["w"] for s in items for w in s).lower().replace("’", "'")


def score(window: list[list[dict]]) -> tuple[float, str]:
    first, last, body = _text(window[:1]), _text(window[-1:]), _text(window)
    tokens = [clean(t) for t in body.split()]
    duration = max(window[-1][-1]["e"] - window[0][0]["s"], 1)
    parts = {
        "Strong hook": 3.0 * min(2, sum(h in first for h in HOOKS + HOOKS_HI)) + (1.5 if "?" in first else 0) + (1.0 if re.search(r"\d", first) else 0),
        "Educational value": 0.7 * min(6, sum(t.startswith(LEARN + LEARN_HI) for t in tokens)),
        "Emotional moment": 1.2 * min(4, sum(t in EMOTION or t in EMOTION_HI for t in tokens)),
        "Interesting discussion": 0.8 * min(4, sum(t in body for t in TALK + TALK_HI)) + 0.5 * min(3, body.count("?")),
        "Strong conclusion": 3.0 * any(e in last for e in ENDINGS + ENDINGS_HI),
    }
    total = sum(parts.values())
    total += 2.0 if re.search(r"[.!?…।][\"')]*$", window[-1][-1]["w"]) else -1.0  # complete thought
    total -= 2.0 if first.startswith(WEAK_STARTS) else 0
    total += min(len(tokens) / duration, 3.0)  # dense speech holds attention
    reason = max(parts, key=parts.get)
    return round(total, 2), reason if parts[reason] > 0 else "Complete thought"


def find(words, min_len=20, max_len=60, count=3, avoid=()) -> list[dict]:
    groups = sentences(words)
    candidates = []
    for i in range(len(groups)):
        for j in range(i, len(groups)):
            start, end = groups[i][0]["s"], groups[j][-1]["e"]
            if end - start > max_len:
                break
            if end - start >= min_len:
                value, reason = score(groups[i:j + 1])
                candidates.append((value, start, end, reason, groups[i]))
    if not candidates and groups:  # short source: offer what fits as a single clip
        start = groups[0][0]["s"]
        fitting = [g for g in groups if g[-1]["e"] - start <= max_len] or groups[:1]
        value, reason = score(fitting)
        candidates = [(value, start, min(fitting[-1][-1]["e"], start + max_len), reason, fitting[0])]
    chosen = []
    for value, start, end, reason, opening in sorted(candidates, key=lambda c: -c[0]):
        free = all(end <= a or start >= b for a, b in avoid)
        if free and all(end <= c["start"] or start >= c["end"] for c in chosen):
            title = " ".join(w["w"] for w in opening[:8]).strip(" ,.;:")
            chosen.append({"start": round(max(0, start - 0.15), 3), "end": round(end + 0.25, 3),
                           "score": value, "reason": reason, "title": title[:70] or "Clip"})
        if len(chosen) == count:
            break
    return sorted(chosen, key=lambda c: -c["score"])


def key_indices(line: list[dict]) -> set[int]:
    """Picks the one word (or number plus the next word) worth emphasising in a caption line."""
    def weight(i):
        token = clean(line[i]["w"])
        if not token or token in STOP:
            return 0
        return len(token) + (12 if any(c.isdigit() for c in token) else 0) + (10 if token in EMOTION or token in EMOTION_HI else 0)

    best = max(range(len(line)), key=weight)
    return {best} if weight(best) > 0 else set()
