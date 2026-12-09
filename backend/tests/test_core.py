import pytest
from app.services import captions, highlights, transcribe, youtube
from app.services.media import MediaError

SRT = "1\n00:00:01,000 --> 00:00:03,000\nHello brave world.\n\n2\n00:00:03,500 --> 00:00:05,000\n<i>Second</i> line\n"

def test_subtitles_parse_with_word_times():
    words = transcribe.parse_subtitles(SRT)
    assert [w["w"] for w in words] == ["Hello", "brave", "world.", "Second", "line"]
    assert words[0]["s"] == 1.0 and words[2]["e"] == pytest.approx(3.0)

def test_empty_subtitles_rejected():
    with pytest.raises(MediaError):
        transcribe.parse_subtitles("nothing here")

def test_style_normalisation_blocks_bad_values():
    s = captions.normalise_style({"preset": "nope", "color": "red;}", "size": 9999, "font": "Evil"})
    assert s["preset"] == "aesthetic" and s["color"] == "#FFFAF0" and s["size"] == 220 and s["font"] == "DM Sans"

def test_ass_text_cannot_inject_tags():
    assert "{" not in captions.safe("a{\\b1}b") and "\\" not in captions.safe("a\\Nb")

def test_every_preset_builds():
    words = [{"w": w, "s": i * 0.4, "e": i * 0.4 + 0.3} for i, w in enumerate("nobody tells you this secret".split())]
    for preset in captions.PRESETS:
        assert "Dialogue:" in captions.build(words, captions.normalise_style({"preset": preset}), 5, "Hi", "Bye")

def test_highlights_prefer_hook_and_do_not_overlap():
    words, t = [], 0.0
    for sentence in ["Here is the secret nobody tells you.", "It took me years to learn.", "Most people never do.", "That is why it matters."] * 6:
        for w in sentence.split():
            words.append({"w": w, "s": t, "e": t + 0.3}); t += 0.35
        t += 0.4
    found = highlights.find(words, 8, 20, 3)
    assert found and all(a["end"] <= b["start"] or b["end"] <= a["start"] for a in found for b in found if a is not b)

@pytest.mark.parametrize("url", ["https://evil.example/watch?v=abcDEF12345", "https://youtube.com.evil.io/watch?v=abcDEF12345", "https://youtube.com/watch?v=x"])
def test_youtube_rejects_bad_links(url):
    with pytest.raises(MediaError):
        youtube.canonical(url)
