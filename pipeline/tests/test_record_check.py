"""OpenAlex sometimes files another work's title and abstract under a DOI. Crossref, which holds the
publisher's own record, is asked whenever the printed reference cannot confirm what OpenAlex said."""

import httpx
import pytest

from topple_pipeline.resolve import resolve_reference

from test_resolve import E503, Net, _fast, ref, store  # noqa: F401

DOI = "10.1000/stats"
OLD = "Global Cancer Statistics 2020: Estimates of Incidence and Mortality for 36 Cancers in 185 Countries"
NEW = "Global cancer statistics 2024: estimates of incidence and mortality for 34 cancers in 186 countries"


def openalex(title=OLD, retracted=False):
    return ("api.openalex.org", httpx.Response(200, json={
        "id": "https://openalex.org/W1", "doi": f"https://doi.org/{DOI}", "title": title,
        "publication_year": 2021, "is_retracted": retracted,
        "abstract_inverted_index": {"Old": [0], "figures.": [1]},
        "authorships": [{"author": {"display_name": "Ann Sung"}}]}))


def crossref(title=NEW, **extra):
    message = {"DOI": DOI, "title": [title], "issued": {"date-parts": [[2026]]},
               "abstract": "<jats:p>New figures.</jats:p>", "author": [{"family": "Bray"}], **extra}
    return ("api.crossref.org", httpx.Response(200, json={"message": message}))


async def look_up(*routes, cache=None, **kw):
    net = Net(list(routes))
    return await resolve_reference(net.client, cache or store(), ref(doi=DOI, **kw)), net


def asked_crossref(net):
    return any("api.crossref.org" in u for u in net.calls)


async def test_crossrefs_record_wins_when_openalex_describes_another_work():
    r, _ = await look_up(openalex(), crossref())
    assert (r.title, r.year, r.abstract, r.label) == (NEW, 2026, "New figures.", "Bray 2026")
    assert r.found == "found" and r.doi == DOI


async def test_a_mismatched_record_never_lends_its_abstract():
    r, _ = await look_up(openalex(), crossref(abstract=None))
    assert r.title == NEW and r.abstract is None


async def test_a_retraction_flag_is_kept_through_a_mismatch():
    r, _ = await look_up(openalex(retracted=True), crossref())
    assert r.openalex_is_retracted is True


@pytest.mark.parametrize("oa,cr", [
    (OLD, OLD.upper() + "."),
    ("Sleep and memory in adults: a randomised trial", "Sleep and memory in adults"),
    ("Water uptake by H2O channels in plants", "Water uptake by H<sub>2</sub>O channels in plants"),
    ("RETRACTED: Sleep and memory in older adults", "Sleep and memory in older adults"),
    ("Sleep and memory in older adults &amp; children", "Sleep and memory in older adults & children"),
])
async def test_the_same_title_written_differently_keeps_openalex(oa, cr):
    r, _ = await look_up(openalex(oa), crossref(cr))
    assert r.abstract == "Old figures."


async def test_crossref_is_not_asked_when_the_printed_title_confirms_openalex():
    r, net = await look_up(openalex(), title=OLD)
    assert r.abstract == "Old figures." and not asked_crossref(net)


async def test_a_printed_title_with_other_numbers_does_not_confirm_openalex():
    r, _ = await look_up(openalex(), crossref(), title=NEW)
    assert r.title == NEW


@pytest.mark.parametrize("answer", [httpx.Response(404), httpx.Response(200, json={"message": {"DOI": DOI}})])
async def test_openalex_stands_when_crossref_has_nothing_to_compare(answer):
    r, _ = await look_up(openalex(), ("api.crossref.org", answer))
    assert r.found == "found" and r.abstract == "Old figures."


async def test_an_unchecked_record_is_used_but_not_cached():
    cache = store()
    r, _ = await look_up(openalex(), ("api.crossref.org", E503), cache=cache)
    assert r.found == "found" and r.abstract == "Old figures."
    r, net = await look_up(openalex(), crossref(), cache=cache)
    assert asked_crossref(net) and r.title == NEW


async def test_the_checked_record_is_cached():
    cache = store()
    await look_up(openalex(), crossref(), cache=cache)
    r, net = await look_up(cache=cache)
    assert r.title == NEW and net.calls == []
