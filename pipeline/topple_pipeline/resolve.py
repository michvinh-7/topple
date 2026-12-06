"""Stage 3: find each reference in OpenAlex, Crossref and PubMed.

Hard rule: `not_found` only on positive evidence. Everything else that fails
(books, odd formats, any registry or network error) is `unresolved`.
"""

from __future__ import annotations

import asyncio
import html
import logging
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from dataclasses import asdict, dataclass, replace
from difflib import SequenceMatcher
from typing import Literal
from urllib.parse import quote, unquote
from xml.etree import ElementTree

import httpx

from topple_pipeline.config import contact_email
from topple_pipeline.extract import RefInput
from topple_pipeline.http import UpstreamError, get_bytes, get_json, openalex_params, polite_params
from topple_pipeline.store import Store

log = logging.getLogger(__name__)

CACHE_TTL = timedelta(hours=24)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def cache_fresh(value: dict, now: datetime) -> bool:
    """True when a cached value carries a parseable `cached_at` under 24 h old."""
    raw = value.get("cached_at")
    if not isinstance(raw, str):
        return False
    try:
        at = datetime.fromisoformat(raw)
    except ValueError:
        return False
    if at.tzinfo is None:
        return False
    return timedelta(0) <= now - at < CACHE_TTL

OPENALEX = "https://api.openalex.org/works"
CROSSREF = "https://api.crossref.org/works"
IDCONV = "https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/"
HANDLES = "https://doi.org/api/handles"
MATCH_THRESHOLD = 0.9
MAX_ABSTRACT = 6000
MAX_TITLE = 500


@dataclass
class Resolved:
    ref_id: str
    found: Literal["found", "not_found", "unresolved"]
    doi: str | None
    title: str | None
    year: int | None
    abstract: str | None
    label: str
    openalex_is_retracted: bool | None = None
    reason: str | None = None  # why it could not be looked up; None when found
    lookup: dict | None = None  # this reference as printed and as extracted; never cached


# ---- small helpers -------------------------------------------------------

_DOI_RE = re.compile(r"^10\.\d{4,9}/\S+$")


def normalise_doi(doi: str) -> str | None:
    """Return a clean DOI or None when the string cannot be a DOI."""
    d = doi.strip().strip("\"'<>,; \t\n").strip()
    d = re.sub(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", "", d, flags=re.I)
    d = unquote(d)
    d = re.split(r"[?#]", d, maxsplit=1)[0]
    d = re.sub(r"\s+", "", d)
    while d:
        if d[-1] in ".,;":
            d = d[:-1]
        elif d[-1] == ")" and d.count(")") > d.count("("):
            d = d[:-1]
        else:
            break
    return d if _DOI_RE.match(d) else None


def _quote(doi: str) -> str:
    return quote(doi, safe="/()")


def _clean(v: object, limit: int) -> str | None:
    if not isinstance(v, str):
        return None
    s = "".join(c for c in v if c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cf"))
    s = re.sub(r"\s+", " ", s).strip()
    return s[:limit] or None


def _year(v: object) -> int | None:
    return v if isinstance(v, int) and not isinstance(v, bool) and 1000 <= v <= 2200 else None


def _norm_title(t: str) -> str:
    return re.sub(r"[^a-z0-9]", "", t.lower())


# Publishers rename a retracted work ("RETRACTED ARTICLE: ..."). The notice that retracts it
# ("Retraction Note: ...") is a different record with almost the same title.
_RETRACTED_PREFIX = re.compile(r"^\s*retracted(\s+article)?\s*:\s*", re.IGNORECASE)
_NOTICE_PREFIX = re.compile(r"^\s*retraction(\s+(note|notice))?\s*:", re.IGNORECASE)


def _work_title(t: str) -> str:
    """The title the work had before it was retracted, normalised."""
    return _norm_title(_RETRACTED_PREFIX.sub("", t))


def _similar(a: str, b: str) -> float:
    """How alike a cited title `a` and a registry title `b` are."""
    if _NOTICE_PREFIX.match(b) and not _NOTICE_PREFIX.match(a):
        return 0.0
    na, nb = _work_title(a), _work_title(b)
    if not na or not nb:
        return 0.0
    return SequenceMatcher(None, na, nb).ratio()


def _same_work_title(a: str | None, b: str | None) -> bool:
    """Whether two titles name one work. Editions of a yearly report differ only in their numbers, so
    near-identical titles must agree on every number; a title may also simply drop the subtitle."""
    a, b = _jats_abstract(a) or "", _jats_abstract(b) or ""
    short, long = sorted((_work_title(a), _work_title(b)), key=len)
    if len(short) >= 20 and long.startswith(short):
        return True
    return _similar(a, b) >= MATCH_THRESHOLD and sorted(re.findall(r"\d+", a)) == sorted(re.findall(r"\d+", b))


# where a title may break into a main title and a subtitle
_SUBTITLE_BREAK = re.compile(r":|\?|\u2013|\u2014|\s-\s|\.\s")


def _adds_subtitle(title: str, full: str) -> bool:
    """Whether `full` is `title` followed by a subtitle. Readers of a reference cannot always tell where
    its title ends, so the extracted one may stop before the subtitle."""
    return any(_work_title(full[: m.start()]) == _work_title(title) for m in _SUBTITLE_BREAK.finditer(full))


TRANSLATED_TITLE_MIN = 80  # normalised characters: shorter titles are too easily shared
TRANSLATION_SHARE = 0.8  # a translation of the whole title is about as long as it
TRANSLATION_WORDS = 3  # words with letters outside ASCII; one could be a name


def _foreign_words(t: str) -> int:
    return sum(any(c.isalpha() and not c.isascii() for c in w) for w in t.split())


def _before_translation(full: str) -> str | None:
    """The original title, when `full` is a long title followed by its translation. Some journals
    register both languages as one title, and a reference prints only one of them."""
    for m in _SUBTITLE_BREAK.finditer(full):
        head, tail = full[: m.start()], full[m.end():]
        size = len(_work_title(head))
        if (size >= TRANSLATED_TITLE_MIN and len(_norm_title(tail)) >= TRANSLATION_SHARE * size
                and not _foreign_words(head) and _foreign_words(tail) >= TRANSLATION_WORDS):
            return head
    return None


# "<data file or supplement>. In: <work it belongs to>"
_PART_OF = re.compile(r"[.\])]\s+in:\s+", re.IGNORECASE)


def _containing_title(title: str) -> str | None:
    parts = _PART_OF.split(title)
    return parts[-1] if len(parts) > 1 and _title_ok(parts[-1]) else None


def _first_author_opens(raw: str, m: dict) -> bool:
    """The printed reference starts with the registry record's first author's surname."""
    authors = m.get("author")
    a0 = authors[0] if isinstance(authors, list) and authors else None
    family = a0.get("family") if isinstance(a0, dict) else None
    if not isinstance(family, str) or not family.strip():
        return False
    number = r"\W*(?:\d+\W+)?"  # "19. ", "[19] "
    return re.match(number + re.escape(family.strip()) + r"\b", raw, re.IGNORECASE) is not None


def _inverted_abstract(idx: object) -> str | None:
    if not isinstance(idx, dict) or not idx:
        return None
    slots: dict[int, str] = {}
    for word, positions in idx.items():
        if not isinstance(positions, list):
            continue
        for p in positions:
            if isinstance(p, int) and 0 <= p < 100_000:
                slots[p] = str(word)
    return _clean(" ".join(slots[p] for p in sorted(slots)), MAX_ABSTRACT)


# Registries send abstracts with a bare "<" in them ("p < .001"), so only a well-formed tag counts as
# markup: a name, then nothing but quoted attributes. Matching any "<...>" deletes whole results sections.
_MARKUP = re.compile(
    r"""<!--.*?-->|<[!?][A-Za-z][^<>]*>"""
    r"""|</?[A-Za-z][\w:.-]*(?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*/?>""",
    re.S,
)


def _jats_abstract(raw: object) -> str | None:
    if not isinstance(raw, str):
        return None
    return _clean(html.unescape(_MARKUP.sub(" ", raw)), MAX_ABSTRACT)


def _surname(name: object) -> str | None:
    if not isinstance(name, str) or not name.strip():
        return None
    return name.split()[-1]


def _label(ref: RefInput, surname: str | None, year: int | None) -> str:
    if surname and year:
        return f"{surname} {year}"
    return ref.raw[:40]


def _from_openalex(ref: RefInput, w: dict, doi_hint: str | None = None) -> Resolved:
    year = _year(w.get("publication_year"))
    auth = w.get("authorships")
    a0 = auth[0] if isinstance(auth, list) and auth else None
    author = a0.get("author") if isinstance(a0, dict) else None
    first = author.get("display_name") if isinstance(author, dict) else None
    doi = w.get("doi")
    doi = (normalise_doi(doi) if isinstance(doi, str) else None) or doi_hint
    ret = w.get("is_retracted")
    return Resolved(
        ref_id=ref.id, found="found", doi=doi.lower() if doi else None,
        title=_clean(w.get("title"), MAX_TITLE), year=year,
        abstract=_inverted_abstract(w.get("abstract_inverted_index")),
        label=_label(ref, _surname(first), year),
        openalex_is_retracted=ret if isinstance(ret, bool) else None,
    )


def _from_crossref(ref: RefInput, m: dict, doi_hint: str | None = None) -> Resolved:
    titles = m.get("title")
    title = titles[0] if isinstance(titles, list) and titles else None
    year = None
    try:
        year = _year(m["issued"]["date-parts"][0][0])
    except (KeyError, IndexError, TypeError):
        pass
    authors = m.get("author")
    a0 = authors[0] if isinstance(authors, list) and authors else None
    fam = a0.get("family") if isinstance(a0, dict) else None
    doi = m.get("DOI")
    doi = (normalise_doi(doi) if isinstance(doi, str) else None) or doi_hint
    return Resolved(
        ref_id=ref.id, found="found", doi=doi.lower() if doi else None,
        title=_clean(title, MAX_TITLE), year=year, abstract=_jats_abstract(m.get("abstract")),
        label=_label(ref, _surname(fam), year),
    )


def _plain(ref: RefInput, found: str, doi: str | None = None, reason: str | None = None) -> Resolved:
    return Resolved(ref_id=ref.id, found=found, doi=doi, title=None, year=None,
                    abstract=None, label=ref.raw[:40], reason=reason)  # type: ignore[arg-type]


def _registry_error(errors: list[str]) -> str:
    # UpstreamError messages name only the host and status, never a URL or key.
    return "Registry error: " + "; ".join(dict.fromkeys(errors))


# ---- lookups -------------------------------------------------------------
# Each returns (Resolved, cacheable). cacheable is False when an UpstreamError
# or an unexpected response shape influenced the verdict, so transient failures
# are retried on the next run. Shape surprises are raised as UpstreamError.

def _oa_work(w: dict | None) -> dict | None:
    if w is None:
        return None
    if not isinstance(w.get("id"), str) and not isinstance(w.get("title"), str):
        raise UpstreamError("openalex returned an unexpected work shape")
    return w


def _cr_work(c: dict | None) -> dict | None:
    if c is None:
        return None
    m = c.get("message")
    if not isinstance(m, dict) or not (m.get("DOI") or m.get("title")):
        raise UpstreamError("crossref returned an unexpected work shape")
    return m


async def _by_doi(client: httpx.AsyncClient, ref: RefInput, doi: str) -> tuple[Resolved, bool]:
    q = _quote(doi)
    errors: list[str] = []
    try:
        w = _oa_work(await get_json(client, f"{OPENALEX}/doi:{q}", openalex_params()))
        if w is not None:
            return await _checked(client, ref, doi, _from_openalex(ref, w, doi))
    except UpstreamError as e:
        errors.append(str(e))
    try:
        m = _cr_work(await get_json(client, f"{CROSSREF}/{q}", polite_params()))
        if m is not None:
            return _from_crossref(ref, m, doi), True
    except UpstreamError as e:
        errors.append(str(e))
    if errors:
        # Any registry error means we cannot claim positive evidence.
        return _plain(ref, "unresolved", doi, _registry_error(errors)), False
    # Both registries said 404. DataCite DOIs (arXiv, Zenodo) can be missing from
    # both, so ask the DOI Handle API before calling it not found.
    try:
        h = await get_json(client, f"{HANDLES}/{q}")
    except UpstreamError as e:
        return _plain(ref, "unresolved", doi, _registry_error([str(e)])), False
    code = None if h is None else h.get("responseCode")
    if h is None or code == 100:
        return _plain(ref, "not_found", doi, "The DOI is not registered"), True
    why = ("The DOI is registered, but neither OpenAlex nor Crossref has it" if code == 1
           else "The DOI resolver gave an unexpected answer")
    return _plain(ref, "unresolved", doi, why), code == 1


async def _checked(client: httpx.AsyncClient, ref: RefInput, doi: str, hit: Resolved) -> tuple[Resolved, bool]:
    """OpenAlex's record for a DOI, unless it describes another work. It sometimes does, abstract and
    all, so when the printed title cannot confirm it, Crossref's record (the publisher's own) decides."""
    if _same_work_title(ref.title, hit.title):
        return hit, True
    try:
        m = _cr_work(await get_json(client, f"{CROSSREF}/{_quote(doi)}", polite_params()))
    except UpstreamError:
        return hit, False  # unchecked: use it now, check again next time
    if m is None:
        return hit, True
    other = _from_crossref(ref, m, doi)
    if not hit.title or not other.title or _same_work_title(hit.title, other.title):
        return hit, True
    log.warning("openalex and crossref disagree on the title for %s; using crossref", ref.id)
    other.openalex_is_retracted = hit.openalex_is_retracted or None  # never lose a known retraction flag
    return other, True


def _is_the_reference(ref: RefInput, hit: Resolved) -> bool:
    """A mistyped PMID is still some paper's PMID, so the record has to agree with the print."""
    if not hit.title or not _year_ok(ref, hit.year):
        return False
    if ref.title and _similar(ref.title, hit.title) >= MATCH_THRESHOLD:
        return True
    return _title_ok(hit.title) and _work_title(hit.title) in _norm_title(ref.raw)


async def _by_pmid(client: httpx.AsyncClient, ref: RefInput, pmid: str) -> tuple[Resolved, bool]:
    """OpenAlex knows PMIDs from all of PubMed; the ID converter only those in PubMed Central."""
    failed = False
    try:
        w = _oa_work(await get_json(client, f"{OPENALEX}/pmid:{pmid}", openalex_params()))
        if w is not None:
            hit = _from_openalex(ref, w)
            if _is_the_reference(ref, hit):
                return hit, True
    except UpstreamError:
        failed = True
    res, cacheable = await _by_idconv(client, ref, pmid)
    # A miss reached while OpenAlex was failing is retried next time.
    return res, cacheable and (res.found == "found" or not failed)


async def _by_idconv(client: httpx.AsyncClient, ref: RefInput, pmid: str) -> tuple[Resolved, bool]:
    params = {"ids": pmid, "format": "json", "tool": "topple"}
    email = contact_email()
    if email:
        params["email"] = email
    try:
        data = await get_json(client, IDCONV, params)
    except UpstreamError as e:
        return _plain(ref, "unresolved", reason=_registry_error([str(e)])), False
    recs = data.get("records") if data else None
    rec = recs[0] if isinstance(recs, list) and recs and isinstance(recs[0], dict) else None
    if rec is None:
        return _plain(ref, "unresolved", reason="PubMed's ID converter returned no record"), False
    if rec.get("status") == "error":
        msg = rec.get("errmsg")
        if isinstance(msg, str) and "invalid" in msg.lower():
            return _plain(ref, "not_found", reason="PubMed says the PMID is invalid"), True
        # e.g. a valid PMID that is simply not in PMC
        return _plain(ref, "unresolved", reason="PubMed could not convert the PMID (it may not be in PMC)"), True
    doi = normalise_doi(rec["doi"]) if isinstance(rec.get("doi"), str) else None
    if doi is None:
        return _plain(ref, "unresolved", reason="PubMed lists no DOI for the PMID"), True
    res, cacheable = await _by_doi(client, ref, doi.lower())
    if res.found == "not_found":
        # PubMed knows this paper, so a missing DOI record proves nothing.
        res = _plain(ref, "unresolved", res.doi, "PubMed knows the PMID, but its DOI has no record")
    return res, cacheable


def _title_ok(t: str) -> bool:
    """Short or generic titles cannot be verified by title search."""
    return len(t.split()) >= 4 and len(_norm_title(t)) >= 20


def _year_ok(ref: RefInput, y: int | None) -> bool:
    # A hit with no year is accepted: the 0.9 title match still has to hold.
    return ref.year is None or y is None or abs(y - ref.year) <= 1


async def _by_title(client: httpx.AsyncClient, ref: RefInput, title: str) -> tuple[Resolved, bool]:
    hit, errors, longer = await _title_search(client, ref, title)
    if hit is not None:
        return hit, not errors and _cacheable_by_title(title, hit)
    if errors:
        return _plain(ref, "unresolved", reason=_registry_error(errors)), False
    if longer:
        return _plain(ref, "unresolved", reason=SUBTITLE_NOT_PRINTED), False
    found = "not_found" if ref.kind == "journal_article" and ref.title and ref.year and ref.venue else "unresolved"
    return _plain(ref, found, reason="No record matches the title"), False


SUBTITLE_NOT_PRINTED = "A record has this title with a subtitle that the reference does not print"


async def _doi_is_anothers(client: httpx.AsyncClient, ref: RefInput, hit: Resolved) -> bool:
    """Whether Crossref says the DOI on this record belongs to a different work. OpenAlex sometimes files
    one work's title and abstract under another's DOI; the title search cannot see that by itself."""
    if not hit.doi:
        return False
    m = _cr_work(await get_json(client, f"{CROSSREF}/{_quote(hit.doi)}", polite_params()))
    if m is None:
        return False
    other = _from_crossref(ref, m, hit.doi)
    return bool(hit.title and other.title) and not _same_work_title(hit.title, other.title)


def _keeping_retraction(hit: Resolved, misfiled: Resolved | None) -> Resolved:
    """`hit`, never losing a retraction flag the set-aside record for the same title carried."""
    if misfiled is not None and misfiled.openalex_is_retracted:
        hit.openalex_is_retracted = True
    return hit


def _cacheable_by_title(title: str, hit: Resolved) -> bool:
    """A match made on the printed subtitle belongs to that reference, not to everyone with this title."""
    return bool(hit.title) and _similar(title, hit.title) >= MATCH_THRESHOLD


async def _title_search(client: httpx.AsyncClient, ref: RefInput, title: str) -> tuple[Resolved | None, list[str], bool]:
    """(matching record or None, registry errors or shape surprises that got in the way, whether a record
    has this title plus a subtitle the reference does not print). A record returned along with errors
    could not be fully checked, so it is not to be cached."""
    errors: list[str] = []
    longer = False
    misfiled: Resolved | None = None  # a matching record under another work's DOI

    def matches(candidate: str, hit: Resolved) -> bool:
        nonlocal longer
        if not _year_ok(ref, hit.year):
            return False
        if _similar(title, candidate) >= MATCH_THRESHOLD:
            return True
        if not _adds_subtitle(title, candidate):
            return False
        original = _before_translation(candidate) or candidate
        printed = _work_title(original) in _norm_title(ref.raw)
        longer = longer or not printed
        return printed

    params: dict = {"search": title, "per_page": 5}
    if ref.year:
        params["filter"] = f"publication_year:{ref.year - 1}-{ref.year + 1}"
    try:
        data = await get_json(client, OPENALEX, openalex_params(params))
        results = data.get("results") if data else None
        if not isinstance(results, list):
            raise UpstreamError("openalex search returned no result list")
        for w in results:
            if isinstance(w, dict) and isinstance(w.get("title"), str):
                hit = _from_openalex(ref, w)
                if matches(w["title"], hit):
                    try:
                        if not await _doi_is_anothers(client, ref, hit):
                            return hit, [], False
                    except UpstreamError as e:
                        return hit, [str(e)], False
                    log.warning("openalex filed the title of %s under another work's doi", ref.id)
                    misfiled = replace(hit, doi=None)
                    break
    except UpstreamError as e:
        errors.append(str(e))
    try:
        data = await get_json(client, CROSSREF, polite_params({"query.bibliographic": ref.raw or title, "rows": 3}))
        msg = data.get("message") if data else None
        items = msg.get("items") if isinstance(msg, dict) else None
        if not isinstance(items, list):
            raise UpstreamError("crossref search returned no item list")
        for m in items:
            t = m.get("title") if isinstance(m, dict) else None
            if isinstance(t, list) and t and isinstance(t[0], str):
                hit = _from_crossref(ref, m)
                if matches(t[0], hit):
                    return _keeping_retraction(hit, misfiled), [], False
        # Nothing has the whole title. If it names a part of a work, accept that work, but only
        # when the same first author wrote it: anyone can print "In:" before a real title.
        work = _containing_title(title)
        for m in items if work else []:
            t = m.get("title") if isinstance(m, dict) else None
            if (isinstance(t, list) and t and isinstance(t[0], str) and _similar(work, t[0]) >= MATCH_THRESHOLD
                    and _first_author_opens(ref.raw or "", m)):
                hit = _from_crossref(ref, m)
                if _year_ok(ref, hit.year):
                    return _keeping_retraction(hit, misfiled), [], False
    except UpstreamError as e:
        errors.append(str(e))
    if misfiled is not None:  # the work exists; only its DOI is unknown
        return misfiled, errors, False
    return None, errors, longer


RAW_MIN_CHARS = 40


async def _by_raw(client: httpx.AsyncClient, ref: RefInput) -> Resolved:
    """No DOI, PMID or usable title: ask Crossref about the printed reference text.

    A hit counts only if its title appears inside that text, so a loose bibliographic
    match is never taken as the source. Never "not_found": a miss is just unresolved.
    """
    raw = ref.raw or ""
    if len(raw) < RAW_MIN_CHARS:
        return _plain(ref, "unresolved", reason="No DOI, PMID or usable title, and the reference is too short to search")
    try:
        data = await get_json(client, CROSSREF, polite_params({"query.bibliographic": raw, "rows": 3}))
    except UpstreamError as e:
        return _plain(ref, "unresolved", reason=_registry_error([str(e)]))
    msg = data.get("message") if data else None
    items = msg.get("items") if isinstance(msg, dict) else None
    norm_raw = _norm_title(raw)
    # Titles exactly as registered first, so a reference to a retraction notice finds the notice;
    # then without a "RETRACTED" prefix, which a reference printed earlier will not carry.
    for as_compared in (_norm_title, _work_title):
        for m in items if isinstance(items, list) else []:
            t = m.get("title") if isinstance(m, dict) else None
            if isinstance(t, list) and t and isinstance(t[0], str) and _title_ok(t[0]) and as_compared(t[0]) in norm_raw:
                return _from_crossref(ref, m)
    return _plain(ref, "unresolved", reason="No Crossref title appears in the printed reference")


# ---- entry point ---------------------------------------------------------

def _normalise_pmid(pmid: str) -> str | None:
    p = re.sub(r"^pmid:?", "", re.sub(r"\s+", "", pmid), flags=re.I)
    return p if p.isdigit() else None


def _target(ref: RefInput) -> tuple[str, str] | None:
    """(mode, cache key); None when nothing usable can be looked up."""
    if ref.doi:
        doi = normalise_doi(ref.doi)
        if doi:
            return "doi", doi.lower()
    if ref.pmid:
        pmid = _normalise_pmid(ref.pmid)
        if pmid:
            return "pmid", f"pmid:{pmid}"
    if ref.title and _title_ok(ref.title):
        return "title", _title_key(ref)
    return None


def _title_key(ref: RefInput) -> str:
    venue = 1 if ref.venue else 0
    return f"title:{_norm_title(ref.title or '')}|{ref.year}|{ref.kind}|{venue}"


def _from_cache(store: Store, key: str, ref: RefInput) -> Resolved | None:
    hit = store.cache_get("resolve", key)
    if hit is not None and cache_fresh(hit, utcnow()):
        try:
            hit.pop("cached_at", None)
            hit["ref_id"] = ref.id
            hit["label"] = hit.get("label") or ref.raw[:40]
            return Resolved(**hit)
        except TypeError:
            log.warning("ignoring malformed resolve cache entry")
    return None


def _remember(store: Store, key: str, ref: RefInput, res: Resolved) -> None:
    d = asdict(res)
    d.pop("lookup")  # belongs to one paper's reference
    if d["label"] == ref.raw[:40]:
        d["label"] = None  # raw fallback is per-reference
    d["cached_at"] = utcnow().isoformat()
    store.cache_put("resolve", key, d)


async def _title_fallback(client: httpx.AsyncClient, store: Store, ref: RefInput, res: Resolved) -> Resolved:
    """The extracted DOI/PMID is untrusted (a typo, mangled text): before giving up on a reference,
    look for its title. Found -> found (with the matched record's DOI); a clean search
    with no match -> keep not_found (identifier and title agree); a registry problem -> unresolved."""
    key = _title_key(ref)
    hit = _from_cache(store, key, ref)
    if hit is not None and hit.found == "found":
        return hit
    found, errors, longer = await _title_search(client, ref, ref.title or "")
    if found is not None:
        if not errors and _cacheable_by_title(ref.title or "", found):
            _remember(store, key, ref, found)
        return found
    if errors:
        return _plain(ref, "unresolved", res.doi, _registry_error(errors))
    if longer:
        return _plain(ref, "unresolved", res.doi, SUBTITLE_NOT_PRINTED)
    if res.reason:
        res.reason += "; no record matches the title either"
    return res


MAX_REFERENCE_SHOWN = 600


def _as_searched(ref: RefInput) -> dict:
    """The reference as printed and as extracted, so a miss can be diagnosed and checked by hand."""
    fields = {"reference": ref.raw[:MAX_REFERENCE_SHOWN], "extracted_title": ref.title,
              "extracted_kind": ref.kind, "extracted_year": ref.year,
              "extracted_doi": ref.doi, "extracted_pmid": ref.pmid}
    return {k: v for k, v in fields.items() if v}


async def resolve_reference(client: httpx.AsyncClient, store: Store, ref: RefInput) -> Resolved:
    res = await _resolve(client, store, ref)
    if res.found != "found":
        res.lookup = _as_searched(ref)
    return res


async def _resolve(client: httpx.AsyncClient, store: Store, ref: RefInput) -> Resolved:
    try:
        target = _target(ref)
        if target is None:
            return await _by_raw(client, ref)
        mode, key = target
        res = _from_cache(store, key, ref)
        if res is None:
            if mode == "pmid":
                res, cacheable = await _by_pmid(client, ref, key[5:])
            elif mode == "title":
                res, cacheable = await _by_title(client, ref, ref.title or "")
            else:
                res, cacheable = await _by_doi(client, ref, key)
            if cacheable:
                _remember(store, key, ref, res)
        # A PMID that leads nowhere says little about the source, so its title is tried too.
        missed = res.found == "not_found" or (mode == "pmid" and res.found == "unresolved")
        if mode != "title" and missed and ref.title and _title_ok(ref.title):
            res = await _title_fallback(client, store, ref, res)
        return res
    except Exception as e:  # never raise to the caller; log the type only
        log.warning("resolve failed for %s: %s", ref.id, type(e).__name__)
        return _plain(ref, "unresolved", reason=f"Lookup failed ({type(e).__name__})")


# ---- abstracts -----------------------------------------------------------

EUROPEPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
ABSTRACT_BATCH = 25  # DOIs per abstract query
ABSTRACT_BUDGET = 20.0  # seconds for all of them, per service; read at call time


async def add_abstracts(client: httpx.AsyncClient, resolved: list[Resolved]) -> bool:
    """OpenAlex and Crossref lack many publishers' abstracts, and a source without one cannot be
    graded. Europe PMC holds many biomedical ones; PubMed is asked for whatever is still missing.
    Best effort: it never raises. False means a lookup failed, so a source still without an
    abstract may have one after all."""
    wanted: dict[str, list[Resolved]] = {}
    for r in resolved:
        if r.found == "found" and r.doi and not r.abstract and not re.search(r'["\\]', r.doi):
            wanted.setdefault(r.doi.lower(), []).append(r)
    ok = True
    for lookup in (_from_europepmc, _from_pubmed):
        missing = {d: rs for d, rs in wanted.items() if not rs[0].abstract}
        if not missing:
            break
        try:
            await asyncio.wait_for(lookup(client, missing), ABSTRACT_BUDGET)
        except Exception as e:  # never raise to the caller; log the type only
            log.warning("abstract lookup failed: %s", type(e).__name__)
            ok = False
    return ok


async def _from_europepmc(client: httpx.AsyncClient, wanted: dict[str, list[Resolved]]) -> None:
    dois = list(wanted)
    for i in range(0, len(dois), ABSTRACT_BATCH):
        query = " OR ".join(f'DOI:"{d}"' for d in dois[i:i + ABSTRACT_BATCH])
        data = await get_json(client, EUROPEPMC, {"query": query, "format": "json",
                                                  "resultType": "core", "pageSize": 100})
        found = data.get("resultList") if data else None
        records = found.get("result") if isinstance(found, dict) else None
        if not isinstance(records, list):
            raise UpstreamError("europe pmc search returned no result list")
        for rec in records:
            doi = rec.get("doi") if isinstance(rec, dict) else None
            text = _jats_abstract(rec.get("abstractText")) if isinstance(doi, str) else None
            for r in wanted.get(doi.lower(), []) if text else []:
                r.abstract = text


def _ncbi_params(**params: object) -> dict:
    """E-utilities params; NCBI asks callers to name their tool and, when one is set, a contact email."""
    out = {"db": "pubmed", "tool": "topple", **params}
    email = contact_email()
    if email:
        out["email"] = email
    return out


async def _from_pubmed(client: httpx.AsyncClient, wanted: dict[str, list[Resolved]]) -> None:
    dois = list(wanted)
    for i in range(0, len(dois), ABSTRACT_BATCH):
        term = " OR ".join(f'"{d}"[AID]' for d in dois[i:i + ABSTRACT_BATCH])
        data = await get_json(client, f"{EUTILS}/esearch.fcgi", _ncbi_params(term=term, retmode="json", retmax=100))
        found = data.get("esearchresult") if data else None
        ids = found.get("idlist") if isinstance(found, dict) else None
        if not isinstance(ids, list):
            raise UpstreamError("pubmed search returned no id list")
        if not ids:
            continue
        body = await get_bytes(client, f"{EUTILS}/efetch.fcgi",
                               _ncbi_params(id=",".join(map(str, ids)), retmode="xml"))
        try:
            root = ElementTree.fromstring(body)
        except ElementTree.ParseError:
            raise UpstreamError("pubmed returned unreadable XML") from None
        if root.tag != "PubmedArticleSet":
            raise UpstreamError("pubmed returned no article set")
        for article in root.findall("PubmedArticle"):
            text = _pubmed_abstract(article)
            for doi in _pubmed_dois(article) if text else ():
                for r in wanted.get(doi, []):
                    r.abstract = text


def _pubmed_dois(article: ElementTree.Element) -> set[str]:
    """The article's own DOIs. Its reference list carries other papers' DOIs, so paths are exact."""
    found = (article.findall("PubmedData/ArticleIdList/ArticleId[@IdType='doi']")
             + article.findall("MedlineCitation/Article/ELocationID[@EIdType='doi']"))
    return {e.text.strip().lower() for e in found if e.text}


def _pubmed_abstract(article: ElementTree.Element) -> str | None:
    parts = []
    for e in article.findall("MedlineCitation/Article/Abstract/AbstractText"):
        text = " ".join("".join(e.itertext()).split())
        if text:
            label = e.get("Label")
            parts.append(f"{label}: {text}" if label else text)
    return _clean(" ".join(parts), MAX_ABSTRACT)
