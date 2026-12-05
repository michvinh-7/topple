"""OpenAlex sometimes files a work's title and abstract under another work's DOI. A record found by title
matches the printed reference by construction, so only Crossref can say whether its DOI does."""

import httpx
import pytest

from topple_pipeline.resolve import resolve_reference

from test_resolve import E503, EMPTY_CR, NF, Net, _fast, ref, store  # noqa: F401

OLD = "Global Cancer Statistics 2020: Estimates of Incidence and Mortality for 36 Cancers in 185 Countries"
NEW = "Global cancer statistics 2024: estimates of incidence and mortality for 34 cancers in 186 countries"
WRONG, RIGHT = "10.1000/stats.2024", "10.1000/stats.2020"
RAW = f"Sung H, et al. {OLD}. CA Cancer J Clin. 2021;71(3):209-49."


def openalex(retracted=False):
    return ("api.openalex.org", httpx.Response(200, json={"results": [{
        "id": "https://openalex.org/W1", "doi": f"https://doi.org/{WRONG}", "title": OLD,
        "publication_year": 2021, "is_retracted": retracted,
        "abstract_inverted_index": {"Old": [0], "figures.": [1]},
        "authorships": [{"author": {"display_name": "Ann Sung"}}]}]}))


def record(doi, title, year=2021):
    return {"DOI": doi, "title": [title], "issued": {"date-parts": [[year]]}, "author": [{"family": "Sung"}]}


def by_doi(title):
    return (f"/works/{WRONG}", httpx.Response(200, json={"message": record(WRONG, title, 2026)}))


def search(*items):
    return ("api.crossref.org/works?", httpx.Response(200, json={"message": {"items": list(items)}}))


async def look_up(*routes, cache=None, **kw):
    net = Net(list(routes))
    kw = {"raw": RAW, "title": OLD, "year": 2021, "venue": "CA Cancer J Clin", **kw}
    return await resolve_reference(net.client, cache or store(), ref(**kw)), net


async def test_a_title_match_under_anothers_doi_takes_the_doi_crossref_has_for_the_title():
    r, _ = await look_up(openalex(), by_doi(NEW), search(record(RIGHT, OLD)))
    assert (r.found, r.doi, r.title) == ("found", RIGHT, OLD)


async def test_without_a_better_record_the_wrong_doi_is_dropped_and_the_match_kept():
    r, _ = await look_up(openalex(), by_doi(NEW), ("api.crossref.org/works?", EMPTY_CR))
    assert (r.found, r.doi, r.title, r.abstract) == ("found", None, OLD, "Old figures.")


async def test_a_retraction_flag_survives_the_change_of_record():
    r, _ = await look_up(openalex(retracted=True), by_doi(NEW), search(record(RIGHT, OLD)))
    assert r.doi == RIGHT and r.openalex_is_retracted is True


@pytest.mark.parametrize("answer", [by_doi(OLD), (f"/works/{WRONG}", NF)], ids=["same title", "not in crossref"])
async def test_the_doi_stays_when_crossref_does_not_contradict_it(answer):
    r, _ = await look_up(openalex(), answer)
    assert (r.found, r.doi) == ("found", WRONG)


async def test_an_unchecked_doi_is_used_but_checked_again_next_time():
    cache = store()
    r, _ = await look_up(openalex(), (f"/works/{WRONG}", E503), cache=cache)
    assert (r.found, r.doi) == ("found", WRONG)
    again, _ = await look_up(openalex(), by_doi(NEW), search(record(RIGHT, OLD)), cache=cache)
    assert again.doi == RIGHT


async def test_a_failed_search_for_the_right_record_is_not_cached():
    cache = store()
    r, _ = await look_up(openalex(), by_doi(NEW), ("api.crossref.org/works?", E503), cache=cache)
    assert (r.found, r.doi) == ("found", None)
    again, _ = await look_up(openalex(), by_doi(NEW), search(record(RIGHT, OLD)), cache=cache)
    assert again.doi == RIGHT


async def test_the_title_fallback_checks_the_doi_too():
    r, _ = await look_up(("works/doi:", NF), ("/works/10.9999", NF), ("doi.org/api/handles", NF),
                         openalex(), by_doi(NEW), search(record(RIGHT, OLD)), doi="10.9999/typo")
    assert (r.found, r.doi) == ("found", RIGHT)
