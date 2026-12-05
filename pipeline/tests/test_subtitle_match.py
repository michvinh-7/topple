"""An extracted title often stops before the subtitle. The registry's longer title then scores below the
match threshold, and a real paper must not be reported as not found because of it."""

import httpx
import pytest

from topple_pipeline.resolve import resolve_reference

from test_resolve import EMPTY_CR, NF, Net, _fast, ref, store  # noqa: F401

MAIN = "Microbiome markers of pancreatic cancer based on vesicles acquired from blood samples"
FULL = f"{MAIN}: A Retrospective Propensity Score Matching Analysis"
# as printed: the colon is missing, which is why the extractor cannot tell where the title ends
PRINTED = f"Kim JR, et al. {MAIN} a retrospective propensity score matching analysis. Biology. 2021;10(3):219."
SHORTENED = f"Kim JR, et al. {MAIN}. Biology. 2021;10(3):219."

NO_OA = ("api.openalex.org", httpx.Response(200, json={"results": []}))
NO_CR = ("api.crossref.org", EMPTY_CR)


def openalex(title=FULL, year=2021):
    return ("api.openalex.org", httpx.Response(200, json={"results": [{
        "id": "https://openalex.org/W1", "doi": "https://doi.org/10.1000/kim", "title": title,
        "publication_year": year, "authorships": [{"author": {"display_name": "Ju Kim"}}]}]}))


def crossref(title=FULL):
    return ("api.crossref.org", httpx.Response(200, json={"message": {"items": [{
        "DOI": "10.1000/kim", "title": [title], "issued": {"date-parts": [[2021]]},
        "author": [{"family": "Kim"}]}]}}))


def cited(raw=PRINTED, **kw):
    return ref(**{"raw": raw, "title": MAIN, "year": 2021, "venue": "Biology", **kw})


async def look_up(*routes, cache=None, **kw):
    return await resolve_reference(Net(list(routes)).client, cache or store(), cited(**kw))


@pytest.mark.parametrize("routes", [(openalex(), NO_CR), (NO_OA, crossref())], ids=["openalex", "crossref"])
async def test_a_title_cut_before_the_subtitle_is_found_when_the_reference_prints_all_of_it(routes):
    r = await look_up(*routes)
    assert (r.found, r.doi, r.title) == ("found", "10.1000/kim", FULL)


async def test_a_longer_record_the_reference_does_not_print_is_unresolved_not_missing():
    r = await look_up(openalex(), crossref(), raw=SHORTENED)
    assert (r.found, r.doi) == ("unresolved", None)
    assert "subtitle" in r.reason


async def test_the_same_holds_after_a_dead_doi():
    r = await look_up(("works/doi:", NF), ("/works/10.9999", NF), ("doi.org/api/handles", NF),
                      openalex(), crossref(), raw=SHORTENED, doi="10.9999/typo")
    assert r.found == "unresolved" and "subtitle" in r.reason


async def test_a_longer_title_without_a_subtitle_break_is_still_no_match():
    other = f"{MAIN} of patients with chronic pancreatitis"
    r = await look_up(openalex(other), crossref(other), raw=f"Kim JR, et al. {other}. Biology. 2021.")
    assert r.found == "not_found"


async def test_a_subtitled_record_from_another_year_is_still_no_match():
    r = await look_up(openalex(year=2012), NO_CR)
    assert r.found == "not_found"


async def test_a_subtitle_match_is_not_reused_for_a_reference_printing_another_subtitle():
    one = f"{MAIN}: a first analysis of the discovery cohort"
    two = f"{MAIN}: a second analysis of the validation cohort"
    cache = store()
    a = await look_up(openalex(one), NO_CR, cache=cache, raw=f"Kim. {one}. 2021.")
    b = await look_up(openalex(two), NO_CR, cache=cache, raw=f"Kim. {two}. 2021.")
    assert (a.title, b.title) == (one, two)
