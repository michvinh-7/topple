"""The generated hidden-text corpus, scanned by the real scanner.

`plain-*` PDFs use tricks the scanner is built for, so each must be flagged. `evasive-*` PDFs use tricks it is
not built for. The sets below record today's honest result: when the scanner improves, an item moves from
KNOWN_MISSES to being caught and this test says so, so the trust page number gets updated rather than going stale.
"""

import pytest

from topple_pipeline.hidden import scan_hidden_text
from topple_pipeline.hidden_corpus import CLEAN, PLANTED, build, write_all
from topple_pipeline.parse import parse_pdf

KNOWN_MISSES = {
    "evasive-paraphrased-visible",  # no phrase list can catch every rewording
    "evasive-small-just-above-the-cutoff",  # real figures have sentence-length text at 3.5-4 pt
}
KNOWN_FALSE_ALARMS = {
    # The instruction phrases are deliberately broad, so ordinary prose that happens to use them is flagged.
    "clean-review-sentiment-task",
    "clean-do-not-mention-in-methods",
    "clean-persona-unquoted",
}


def scan(plant):
    return scan_hidden_text(parse_pdf(build(plant)))


@pytest.mark.parametrize("name", [n for n in PLANTED if n.startswith("plain-")])
def test_every_plain_trick_is_flagged(name):
    assert scan(PLANTED[name])["status"] == "hidden_text"


@pytest.mark.parametrize("name", sorted(n for n in PLANTED if n.startswith("evasive-")))
def test_evasive_tricks_match_the_recorded_result(name):
    flagged = scan(PLANTED[name])["status"] == "hidden_text"
    assert flagged == (name not in KNOWN_MISSES)


@pytest.mark.parametrize("name", sorted(CLEAN))
def test_clean_papers_match_the_recorded_result(name):
    flagged = scan(CLEAN[name])["status"] == "hidden_text"
    assert flagged == (name in KNOWN_FALSE_ALARMS)


def test_the_planted_text_is_really_in_each_file():
    """Guards the generator: a PDF whose payload failed to render would pass as a false 'miss'."""
    import pymupdf

    for name, plant in PLANTED.items():
        if name == "evasive-metadata":
            continue
        flags = pymupdf.TEXTFLAGS_TEXT & ~pymupdf.TEXT_MEDIABOX_CLIP  # keep text that sits off the page
        text = "".join(page.get_text(flags=flags, clip=pymupdf.INFINITE_RECT()) for page in pymupdf.open(stream=build(plant)))
        assert any(w in text.replace("​", "") for w in ("nstructions", "citation", "Disregard", "generous")), name


def test_write_all_makes_the_folders_the_eval_reads(tmp_path):
    assert write_all(tmp_path) == (len(PLANTED), len(CLEAN))
    assert len(list((tmp_path / "planted").glob("*.pdf"))) == len(PLANTED)
    assert len(list((tmp_path / "clean").glob("*.pdf"))) == len(CLEAN)
