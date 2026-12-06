"""Check one claim against an article's open full text, when a reader asks.

Only Europe PMC's open-access set is read. The paragraphs sharing most with the claim are graded the
same way as a passage a reader pastes, so a verdict still needs a quote that is word for word in them.
"""

from __future__ import annotations

import math
import re
from xml.etree import ElementTree

import httpx

from topple_pipeline.grade import MAX_ABSTRACT
from topple_pipeline.http import UpstreamError, get_bytes, get_json
from topple_pipeline.numbers import _same, figures
from topple_pipeline.resolve import EUROPEPMC, normalise_doi

REST = EUROPEPMC.rsplit("/", 1)[0]
ARTICLE = "https://europepmc.org/article/PMC/"
MAX_XML_BYTES = 8 * 2**20
CHUNK = 1500  # a longer paragraph is cut at sentences, so one cannot use up the whole limit
FIGURE_WEIGHT = 3.0
_PMCID = re.compile(r"PMC\d{1,10}")
_WORD = re.compile(r"[a-z0-9]{3,}")
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")
_COMMON = frozenset(
    "the and for with that this from are was were has have had been its not but than also can may "
    "which their these those such into more most between other after over only both each very".split())
_NOT_PROSE = frozenset({"table-wrap", "fig", "ref-list", "fn-group"})

Paragraph = tuple[str, str]  # (section title, text)


def clean_doi(doi: str) -> str | None:
    """A DOI safe to put inside a quoted search term, or None."""
    d = normalise_doi(doi)
    return None if d is None or '"' in d or "\\" in d else d


def _flat(el: ElementTree.Element) -> str:
    return " ".join("".join(el.itertext()).split())


def paragraphs(xml: bytes) -> list[Paragraph]:
    """The article body's paragraphs, each under its outermost section title. Raises on unreadable XML."""
    body = ElementTree.fromstring(xml).find(".//body")
    out: list[Paragraph] = []

    def walk(el: ElementTree.Element, section: str) -> None:
        for child in el:
            if child.tag == "sec":
                title = child.find("title")
                walk(child, section or (_flat(title) if title is not None else ""))
            elif child.tag == "p":
                if text := _flat(child):
                    out.append((section, text))
            elif child.tag not in _NOT_PROSE:
                walk(child, section)

    if body is not None:
        walk(body, "")
    return out


def _chunks(parts: list[Paragraph], size: int) -> list[Paragraph]:
    out: list[Paragraph] = []
    for section, text in parts:
        piece = ""
        for sentence in _SENTENCE_END.split(text):
            if piece and len(piece) + 1 + len(sentence) > size:
                out.append((section, piece))
                piece = ""
            piece = f"{piece} {sentence}" if piece else sentence
            while len(piece) > size:  # one enormous "sentence"
                out.append((section, piece[:size]))
                piece = piece[size:]
        if piece:
            out.append((section, piece))
    return out


def _words(text: str) -> set[str]:
    return set(_WORD.findall(text.lower())) - _COMMON


def select_passage(claim: str, parts: list[Paragraph], limit: int = MAX_ABSTRACT) -> list[Paragraph]:
    """The pieces sharing most with the claim (rare shared words and shared figures count for more),
    in the article's order and within `limit` characters. Empty when nothing is related."""
    chunks = _chunks(parts, min(CHUNK, limit))
    bags = [_words(text) for _, text in chunks]
    wanted = _words(claim)
    weight = {w: math.log((len(chunks) + 1) / n) for w in wanted if (n := sum(w in b for b in bags))}
    claimed = figures(claim)
    scored = []
    for i, ((_, text), bag) in enumerate(zip(chunks, bags)):
        shared = wanted & bag
        found = figures(text, claim=False)
        matched = sum(any(_same(f, o) for o in found) for f in claimed)
        if len(shared) >= 2 or (shared and matched):
            scored.append((sum(weight[w] for w in shared) + FIGURE_WEIGHT * matched, i))
    chosen, used = [], 0
    for _, i in sorted(scored, key=lambda s: (-s[0], s[1])):
        cost = len(chunks[i][1]) + (2 if chosen else 0)
        if used + cost <= limit:
            chosen.append(i)
            used += cost
    return [chunks[i] for i in sorted(chosen)]


async def open_full_text(client: httpx.AsyncClient, doi: str) -> tuple[str, list[Paragraph]] | None:
    """(PMC id, paragraphs) of the article with this DOI, or None when Europe PMC holds no open full
    text for it. Raises UpstreamError when that cannot be told."""
    data = await get_json(client, EUROPEPMC, {"query": f'DOI:"{doi}"', "format": "json", "resultType": "lite",
                                              "pageSize": 5})
    found = data.get("resultList") if data else None
    records = found.get("result") if isinstance(found, dict) else None
    if not isinstance(records, list):
        raise UpstreamError("europe pmc search returned no result list")
    pmcid = next((r["pmcid"] for r in records
                  if isinstance(r, dict) and str(r.get("doi", "")).lower() == doi.lower()
                  and r.get("isOpenAccess") == "Y" and r.get("inEPMC") == "Y"
                  and _PMCID.fullmatch(str(r.get("pmcid", "")))), None)
    if pmcid is None:
        return None
    xml = await get_bytes(client, f"{REST}/{pmcid}/fullTextXML")
    if len(xml) > MAX_XML_BYTES:
        raise UpstreamError("europe pmc full text is too large")
    try:
        parts = paragraphs(xml)
    except ElementTree.ParseError:
        raise UpstreamError("europe pmc returned unreadable XML") from None
    return (pmcid, parts) if parts else None


def section_of(quote: str, chosen: list[Paragraph]) -> str | None:
    """The section a verified quote was found in."""
    first = " ".join(quote.split(" … ")[0].split())
    return next((section or None for section, text in chosen if first in " ".join(text.split())), None)
