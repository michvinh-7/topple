"""Sources whose abstract OpenAlex and Crossref lack are looked up in Europe PMC, then PubMed."""

import asyncio

import httpx
import pytest

from topple_pipeline import http, resolve
from topple_pipeline.resolve import Resolved, add_abstracts

from fakes import pubmed_xml
from test_resolve import E503, Net, _fast  # noqa: F401


def src(doi, abstract=None, found="found", ref_id="cit_1"):
    return Resolved(ref_id, found, doi, "A title", 2020, abstract, "Smith 2020")


def epmc(*records):
    return httpx.Response(200, json={"resultList": {"result": list(records)}})


def found_ids(*ids):
    return ("esearch.fcgi", httpx.Response(200, json={"esearchresult": {"idlist": list(ids)}}))


def fetched(xml):
    return ("efetch.fcgi", httpx.Response(200, text=xml))


NO_PUBMED = found_ids()


async def test_missing_abstracts_are_filled_in_one_request():
    a, b, c = src("10.1/a"), src("10.1/b"), src("10.1/b", ref_id="cit_3")
    net = Net([("europepmc", epmc(
        {"doi": "10.1/B", "abstractText": "<h4>Results</h4>Drug &amp; placebo did not differ."},
        {"doi": "10.1/a", "abstractText": "Sleep helps."}))])
    await add_abstracts(net.client, [a, b, c])
    assert a.abstract == "Sleep helps."
    assert b.abstract == c.abstract == "Results Drug & placebo did not differ."
    assert len(net.calls) == 1


async def test_nothing_is_asked_when_no_source_needs_an_abstract():
    kept = src("10.1/a", abstract="Already here.")
    net = Net([])
    assert await add_abstracts(net.client, [kept, src(None), src("10.1/x", found="unresolved"), src('10.1/q"uote')]) is True
    assert net.calls == [] and kept.abstract == "Already here."


async def test_a_record_for_another_doi_is_ignored():
    a = src("10.1/a")
    net = Net([("europepmc", epmc({"doi": "10.1/other", "abstractText": "Not this paper."},
                                  {"abstractText": "No DOI at all."})), NO_PUBMED])
    assert await add_abstracts(net.client, [a]) is True
    assert a.abstract is None


async def test_many_sources_are_asked_about_in_batches():
    many = [src(f"10.1/{i}", ref_id=f"cit_{i}") for i in range(resolve.ABSTRACT_BATCH + 1)]
    net = Net([("europepmc", epmc()), NO_PUBMED])
    await add_abstracts(net.client, many)
    assert sum("europepmc" in u for u in net.calls) == 2
    assert sum("esearch" in u for u in net.calls) == 2


@pytest.mark.parametrize("answer", [E503, httpx.Response(200, json={"odd": 1}),
                                    httpx.Response(200, json={"resultList": {"result": "no"}})])
async def test_a_failing_lookup_leaves_the_source_as_it_was(answer):
    a = src("10.1/a")
    assert await add_abstracts(Net([("europepmc", answer), NO_PUBMED]).client, [a]) is False
    assert a.abstract is None and a.found == "found"


async def test_a_slow_lookup_is_abandoned(monkeypatch):
    monkeypatch.setattr(resolve, "ABSTRACT_BUDGET", 0.05)

    async def stall(request):
        await asyncio.sleep(5)
        return epmc()

    a = src("10.1/a")
    async with httpx.AsyncClient(transport=httpx.MockTransport(stall)) as client:
        assert await asyncio.wait_for(add_abstracts(client, [a]), 1) is False
    assert a.abstract is None


# ---- PubMed fallback -----------------------------------------------------


@pytest.mark.parametrize("first", [E503, epmc()])
async def test_pubmed_fills_what_europe_pmc_did_not(first):
    a = src("10.1/A")
    net = Net([("europepmc", first), found_ids("11"), fetched(pubmed_xml(("10.1/a", "Sleep helps.")))])
    done = await add_abstracts(net.client, [a])
    assert a.abstract == "Sleep helps."
    assert done is (first.status_code == 200)


async def test_pubmed_is_not_asked_when_europe_pmc_had_everything():
    net = Net([("europepmc", epmc({"doi": "10.1/a", "abstractText": "Sleep helps."}))])
    assert await add_abstracts(net.client, [src("10.1/a")]) is True
    assert len(net.calls) == 1


async def test_pubmed_is_asked_only_for_what_is_still_missing():
    a, b = src("10.1/a"), src("10.1/b", ref_id="cit_2")
    net = Net([("europepmc", epmc({"doi": "10.1/a", "abstractText": "From Europe PMC."})),
               found_ids("11"), fetched(pubmed_xml(("10.1/b", "From PubMed.")))])
    await add_abstracts(net.client, [a, b])
    assert (a.abstract, b.abstract) == ("From Europe PMC.", "From PubMed.")
    search = httpx.URL(next(u for u in net.calls if "esearch" in u))
    assert search.params["term"] == '"10.1/b"[AID]'
    assert search.params["retmax"] == "100" and search.params["tool"] == "topple"  # NCBI's default is 20


async def test_a_structured_pubmed_abstract_keeps_every_section_and_its_markup_text():
    xml = ("<PubmedArticleSet><PubmedArticle><MedlineCitation><Article>"
           '<ELocationID EIdType="doi">10.1/a</ELocationID><Abstract>'
           '<AbstractText Label="METHODS">We used <i>E. coli</i> &amp; mice.</AbstractText>'
           '<AbstractText Label="RESULTS">Growth fell.</AbstractText>'
           "</Abstract></Article></MedlineCitation></PubmedArticle></PubmedArticleSet>")
    a = src("10.1/a")
    await add_abstracts(Net([("europepmc", epmc()), found_ids("11"), fetched(xml)]).client, [a])
    assert a.abstract == "METHODS: We used E. coli & mice. RESULTS: Growth fell."


async def test_a_doi_in_a_pubmed_reference_list_is_not_the_articles_doi():
    xml = pubmed_xml(("10.1/other", "Not this paper.")).replace(
        "</PubmedData>", '<ReferenceList><Reference><ArticleIdList><ArticleId IdType="doi">10.1/a</ArticleId>'
        "</ArticleIdList></Reference></ReferenceList></PubmedData>")
    a = src("10.1/a")
    await add_abstracts(Net([("europepmc", epmc()), found_ids("11"), fetched(xml)]).client, [a])
    assert a.abstract is None


@pytest.mark.parametrize("routes", [
    [("esearch.fcgi", E503)],
    [("esearch.fcgi", httpx.Response(200, json={"odd": 1}))],
    [("esearch.fcgi", httpx.Response(200, json={"esearchresult": {"ERROR": "backend failed"}}))],
    [found_ids("11"), ("efetch.fcgi", E503)],
    [found_ids("11"), ("efetch.fcgi", httpx.Response(404))],
    [found_ids("11"), fetched("<html>busy")],
    [found_ids("11"), fetched("<eFetchResult><ERROR>nope</ERROR></eFetchResult>")],
])
async def test_a_failing_pubmed_lookup_is_reported(routes):
    a = src("10.1/a")
    assert await add_abstracts(Net([("europepmc", epmc()), *routes]).client, [a]) is False
    assert a.abstract is None and a.found == "found"


async def test_pubmed_requests_are_spaced_to_the_published_limit(monkeypatch):
    waits = []

    async def sleep(seconds):
        waits.append(seconds)

    monkeypatch.setattr(http, "pace_sleep", sleep)
    monkeypatch.setattr(http, "clock", lambda: 100.0)
    many = [src(f"10.1/{i}", ref_id=f"cit_{i}") for i in range(resolve.ABSTRACT_BATCH * 2)]
    await add_abstracts(Net([("europepmc", epmc()), NO_PUBMED]).client, many)
    assert waits == [pytest.approx(1 / 3)]
