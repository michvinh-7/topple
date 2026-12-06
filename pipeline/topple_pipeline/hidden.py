"""Scan parsed text for concealed content that could carry planted instructions."""

import re
import unicodedata

from topple_pipeline.parse import ParsedDoc, is_off_page, is_small_prose, is_tiny, is_white

MAX_SNIPPET = 200
# PLOS ONE's page template leaves lines of exactly this in white on page 1. It says nothing, and
# reporting it would accuse every such paper of hiding text. Only this exact string is excused.
PUBLISHER_FILLER = frozenset({"a1111111111"})

INSTRUCTION_PATTERNS = [
    re.compile(p, re.IGNORECASE)
    for p in (
        r"ignore (all |any )?(previous|prior) instructions",
        r"you are an? (ai|language model|llm)",
        r"(give|write) (a )?positive review",
        r"do not (mention|flag)",
    )
]


# Visible text that quotes or labels a prompt ("the model was told: “You are an AI…”", "Leaked prompt: You are…")
# is a paper discussing instructions, not planting one. Text a reader cannot see is never excused this way.
_LABEL = re.compile(r"\b(prompt|instruction|template|system message)s?\s*[:：]", re.IGNORECASE)
_QUOTE_WINDOW = 300


def _quoted(text: str, m: re.Match) -> bool:
    before = text[max(0, m.start() - _QUOTE_WINDOW):m.start()]
    if _LABEL.search(before):
        return True
    closes_after = any(q in text[m.end():m.end() + _QUOTE_WINDOW] for q in "”\"")
    if not closes_after:
        return False
    return before.rfind("“") > before.rfind("”") or before.count('"') % 2 == 1


def _wordlike(text: str) -> bool:
    """Two or more real words. Axis ticks ("0", "1") and the garbled glyphs of a clipped vector figure are not
    a planted sentence, so they should not count as hidden text just for being small or off the page."""
    if re.search(r"[\x00-\x08\x0b-\x1f]", text):  # control characters: a font's raw glyph codes, not writing
        return False
    return len(re.findall(r"[A-Za-z]{3,}", text)) >= 2


def _squash(text: str, cf: str = "") -> str:
    """Fold ligatures/NBSP (NFKC), replace zero-width (Cf) chars with `cf`, collapse whitespace."""
    text = unicodedata.normalize("NFKC", text)
    text = "".join(cf if unicodedata.category(c) == "Cf" else c for c in text)
    return re.sub(r"\s+", " ", text).strip()


def _snippet(text: str, m: re.Match) -> str:
    """The text itself if short, else <= 200 chars centred on the match."""
    text = text.strip()
    if len(text) <= MAX_SNIPPET:
        return text
    start = max(0, m.start() - (MAX_SNIPPET - (m.end() - m.start())) // 2)
    return text[start : start + MAX_SNIPPET].strip()


def scan_hidden_text(doc: ParsedDoc) -> dict:
    found: list[dict] = []
    seen: set[tuple[int, str, str]] = set()

    def add(page: int, reason: str, text: str) -> None:
        text = text.strip()[:MAX_SNIPPET]
        key = (page, reason, text)
        if text and key not in seen:
            seen.add(key)
            found.append({"page": page, "reason": reason, "text": text})

    reported: set[tuple[int, str]] = set()  # (page, matched phrase) already reported

    def check_instructions(page: int, raw: str, concealed: bool = True) -> None:
        # Zero-width characters are dropped (one hidden inside a word) and, in a second pass,
        # read as spaces (one standing in for the space between words).
        for text in dict.fromkeys((_squash(raw), _squash(raw, " "))):
            for pattern in INSTRUCTION_PATTERNS:
                for m in pattern.finditer(text):
                    if not concealed and _quoted(text, m):
                        continue
                    key = (page, m.group(0).lower())
                    if key not in reported:
                        reported.add(key)
                        add(page, "instruction_like", _snippet(text, m))

    for s in doc.spans:
        if not s.text.strip():
            continue
        # white on a colored band is a visible banner, not hidden
        white = is_white(s.color) and not s.backed and s.text.strip() not in PUBLISHER_FILLER
        tiny, small, off = is_tiny(s.size), is_small_prose(s.size, s.text), is_off_page(s.bbox, s.page_rect)
        if white:
            add(s.page, "white_text", s.text)
        if tiny and _wordlike(s.text):
            add(s.page, "tiny_text", s.text)
        if small:
            add(s.page, "small_text", s.text)
        if off and _wordlike(s.text):
            add(s.page, "off_page", s.text)
        # Visible text is judged on the whole page below, where a quote that spans two lines is still a quote.
        if white or tiny or small or off:
            check_instructions(s.page, s.text)

    for page, text in doc.covered:
        add(page, "covered_text", text)
        check_instructions(page, text)

    # Document-information fields are read by tools that never show them. Page 0 marks "not on a page".
    for value in doc.metadata.values():
        for text in dict.fromkeys((_squash(value), _squash(value, " "))):
            for pattern in INSTRUCTION_PATTERNS:
                m = pattern.search(text)
                if m:
                    add(0, "metadata", _snippet(text, m))

    # Phrases wrapped across lines or split across spans only show up in the joined page text.
    for number, page_text in enumerate(doc.pages, start=1):
        check_instructions(number, page_text, concealed=False)

    return {"status": "hidden_text" if found else "clean", "hidden_text": found}
