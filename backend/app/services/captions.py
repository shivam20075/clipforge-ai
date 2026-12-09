"""Builds animated ASS subtitles (rendered by FFmpeg's libass) on a 1080x1920 canvas."""
import re

from .. import config
from .highlights import key_indices

W, H = 1080, 1920
FONTS = ["Anton", "Archivo Black", "DM Sans", "Inter", "Lora", "TeX Gyre Chorus", "Poppins"]
DEVANAGARI = re.compile(r"[\u0900-\u097F]")

PRESETS = {
    "aesthetic": dict(font="DM Sans", size=84, color="#FFFAF0", highlight="#FFE9C7", outline=2, shadow=3, position=18, uppercase=False),
    "punch":     dict(font="Anton", size=156, color="#FFFFFF", highlight="#FFE14A", outline=9, shadow=4, position=20, uppercase=True),
    "clean":     dict(font="Inter", size=88, color="#FFFFFF", highlight="#B99BFF", outline=2, shadow=2, position=16, uppercase=False),
    "arcade":    dict(font="Archivo Black", size=104, color="#8FF6FF", highlight="#FF3EA5", outline=5, shadow=6, position=24, uppercase=True),
    "podcast":   dict(font="DM Sans", size=88, color="#FFFFFF", highlight="#C9AAFF", outline=16, shadow=0, position=15, uppercase=False),
    "cinema":    dict(font="Lora", size=80, color="#F6EAD2", highlight="#FFD596", outline=1, shadow=2, position=15, uppercase=False),
}


def script_font(hindi: bool = False) -> str:
    if hindi:  # the script fonts have no Devanagari glyphs
        return "Poppins"
    return "Great Vibes" if (config.FONTS / "GreatVibes-Regular.ttf").exists() else "TeX Gyre Chorus"


def normalise_style(raw: dict | None) -> dict:
    """Accepts only known fields with safe values, since they end up inside a subtitle script."""
    raw = raw if isinstance(raw, dict) else {}
    preset = raw.get("preset") if raw.get("preset") in PRESETS else "aesthetic"
    style = {"preset": preset, **PRESETS[preset]}
    if raw.get("font") in FONTS:
        style["font"] = raw["font"]
    for key, low, high in (("size", 40, 220), ("outline", 0, 20), ("shadow", 0, 12), ("position", 6, 70)):
        if isinstance(raw.get(key), (int, float)):
            style[key] = int(min(high, max(low, raw[key])))
    for key in ("color", "highlight"):
        if isinstance(raw.get(key), str) and re.fullmatch(r"#[0-9a-fA-F]{6}", raw[key]):
            style[key] = raw[key].upper()
    if isinstance(raw.get("uppercase"), bool):
        style["uppercase"] = raw["uppercase"]
    return style


def colour(hex_value: str) -> str:
    r, g, b = hex_value[1:3], hex_value[3:5], hex_value[5:7]
    return f"&H{b}{g}{r}&"


def safe(text: str) -> str:
    return text.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", " ")


def stamp(t: float) -> str:
    cs = max(0, int(round(t * 100)))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def lines_of(words: list[dict], max_words=4, max_chars=22) -> list[list[dict]]:
    lines, current = [], []
    for word in words:
        if current:
            chars = sum(len(w["w"]) + 1 for w in current) + len(word["w"])
            if (len(current) >= max_words or chars > max_chars or word["s"] - current[-1]["e"] > 0.5
                    or re.search(r"[.!?।]$", current[-1]["w"])):
                lines.append(current)
                current = []
        current.append(word)
    if current:
        lines.append(current)
    return lines


def timed_lines(words):
    """Yields (line, end_of_line_time)."""
    lines = lines_of(words)
    for n, line in enumerate(lines):
        limit = lines[n + 1][0]["s"] if n + 1 < len(lines) else line[-1]["e"] + 0.6
        yield line, max(line[0]["s"] + 0.1, min(line[-1]["e"] + 0.35, limit))


def _event(start, end, text, style="Main"):
    return f"Dialogue: 0,{stamp(start)},{stamp(end)},{style},,0,0,0,,{text}"


def _word_events(line, end, style):
    preset, keys = style["preset"], key_indices(line)
    base, high = colour(style["color"]), colour(style["highlight"])
    for i, active in enumerate(line):
        begin = active["s"]
        finish = line[i + 1]["s"] if i + 1 < len(line) else end
        parts = []
        for j, word in enumerate(line):
            text = safe(word["w"].upper() if style["uppercase"] else word["w"])
            reset = rf"\alpha&H00&\fscx100\fscy100\1c{base}\3c&H10080A&\bord{style['outline']}"
            tags = reset
            if preset == "punch" and j == i:
                peak = 134 if j in keys else 118
                tags += rf"\1c{high}\fscx80\fscy80\t(0,90,\fscx{peak}\fscy{peak})\t(90,200,\fscx110\fscy110)"
            elif preset == "arcade" and j == i:
                tags += rf"\1c&HFFFFFF&\3c{high}\bord{style['outline'] + 9}\fscx135\fscy135\t(0,160,\fscx110\fscy110)"
            elif preset == "clean":
                if j == i:
                    tags += r"\t(0,160,\fscx110\fscy110)"
                    tags += rf"\1c{high}"
                elif j > i:
                    tags += r"\alpha&H80&"
            parts.append("{" + tags + "}" + text)
        prefix = ""
        if i == 0:
            prefix = {"punch": r"{\fad(60,0)}", "arcade": r"{\fad(80,0)\frz3}", "clean": r"{\fad(180,0)}"}.get(preset, "")
        elif preset == "arcade":
            prefix = r"{\frz3}"
        yield _event(begin, finish, prefix + " ".join(parts))


def _aesthetic_events(line, end, style):
    """Small words and one large script word, each appearing as it is spoken."""
    keys = key_indices(line)
    rows = []
    for i, word in enumerate(line):
        big = i in keys
        if rows and rows[-1][0] == big:
            rows[-1][1].append((i, word))
        else:
            rows.append((big, [(i, word)]))
    sizes = []
    for big, items in rows:
        size = style["size"]
        if big:
            letters = len(" ".join(w["w"] for _, w in items))
            size = int(min(style["size"] * 3.3, 940 / max(letters * 0.42, 1)))
        sizes.append(size)
    bottom = H - H * style["position"] / 100
    positions = []
    for size, (big, _) in zip(reversed(sizes), reversed(rows)):
        height = size * (0.86 if big else 1.08)
        positions.insert(0, int(bottom - height / 2))
        bottom -= height
    for i, active in enumerate(line):
        begin = active["s"]
        finish = line[i + 1]["s"] if i + 1 < len(line) else end
        for (big, items), size, y in zip(rows, sizes, positions):
            if items[0][0] > i:
                continue
            parts = []
            for j, word in items:
                if j < i:
                    tags = r"\alpha&H00&\blur1"
                elif j == i:
                    tags = r"\alpha&HFF&\blur8\t(0,240,\alpha&H00&\blur1)"
                else:
                    tags = r"\alpha&HFF&"
                text = word["w"] if big else word["w"].lower()
                parts.append("{" + tags + "}" + safe(text.upper() if style["uppercase"] else text))
            head = rf"\an5\pos({W // 2},{y})\fs{size}"
            if big:
                head += rf"\fn{script_font(style.get("hindi", False))}\1c{colour(style['highlight'])}"
            yield _event(begin, finish, "{" + head + "}" + " ".join(parts))


def _line_event(line, end, style):
    preset, keys = style["preset"], key_indices(line)
    parts = []
    for i, word in enumerate(line):
        text = safe(word["w"].upper() if style["uppercase"] else word["w"])
        if preset == "podcast":
            until = line[i + 1]["s"] if i + 1 < len(line) else word["e"]
            parts.append(rf"{{\kf{max(1, int((until - word['s']) * 100))}}}{text}")
        else:
            tint = style["highlight"] if i in keys else style["color"]
            parts.append(rf"{{\1c{colour(tint)}}}{text}")
    head = r"{\fad(120,60)\fscx88\fscy88\t(0,200,\fscx100\fscy100)}" if preset == "podcast" else r"{\fad(450,250)\fsp0\t(\fsp3)}"
    return _event(line[0]["s"], end, head + " ".join(parts))


def build(words, style, duration, intro="", outro="") -> str:
    """`words` use clip-relative times."""
    hindi = any(DEVANAGARI.search(w["w"]) for w in words)
    style = {**style, "hindi": hindi, **({"font": "Poppins"} if hindi else {})}
    preset = style["preset"]
    primary, secondary = style["color"], style["color"]
    border_style, outline_colour, italic = 1, "&H0010080A", -1 if preset == "cinema" and not hindi else 0
    bold = -1 if hindi else 0
    if preset == "podcast":
        primary, secondary = style["highlight"], "#8D88A8"
        border_style, outline_colour = 3, "&H26160C0C"
    margin = int(H * style["position"] / 100)

    def row(name, font, size, primary_, secondary_, border, outline, shadow, align, margin_v, italic_=0):
        return (f"Style: {name},{font},{size},{colour(primary_)[:-1]},{colour(secondary_)[:-1]},{outline_colour},&H66000000,"
                f"{bold},{italic_},0,0,100,100,0,0,{border},{outline},{shadow},{align},70,70,{margin_v},1")

    head = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, "
        "StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        row("Main", style["font"], style["size"], primary, secondary, border_style, style["outline"], style["shadow"], 2, margin, italic),
        row("Title", "Inter", 76, "#FFFFFF", "#FFFFFF", 1, 5, 3, 8, 230),
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    events = []
    for line, end in timed_lines(words):
        end = min(end, duration)
        if preset == "aesthetic":
            events.extend(_aesthetic_events(line, end, style))
        elif preset in ("podcast", "cinema"):
            events.append(_line_event(line, end, style))
        else:
            events.extend(_word_events(line, end, style))
    if intro:
        events.append(_event(0, min(2.5, duration), r"{\fad(250,300)}" + safe(intro), "Title"))
    if outro:
        events.append(_event(duration, duration + 2, rf"{{\an5\pos({W // 2},{H // 2})\fad(300,0)}}" + safe(outro), "Title"))
    return "\n".join(head + events) + "\n"
