"""Does Topple Live's evidence search find the paper a claim came from? Free: OpenAlex only, no Claude."""

from __future__ import annotations

import httpx

from topple_pipeline.live_retrieval import rank_of, retrieval_report, run_retrieval, summarize


def _work(doi, abstract=True):
    return {"doi": f"https://doi.org/{doi}", "title": f"T {doi}",
            "abstract_inverted_index": {"word": [0]} if abstract else None}


def test_rank_is_one_based_and_ignores_works_without_an_abstract_like_the_real_search():
    works = [_work("10.1/x", abstract=False), _work("10.1/a"), _work("10.1/B"), _work("10.1/c")]
    assert rank_of("10.1/b", works) == 2  # case-insensitive; the abstract-less work isn't counted
    assert rank_of("10.1/zzz", works) is None


async def test_each_sample_is_searched_with_its_claim_and_scored_by_where_its_source_lands():
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.url.params["search"], request.url.params["filter"]))
        order = ["10.9/other", "10.1/found"] if "first" in request.url.params["search"] else ["10.9/other"]
        return httpx.Response(200, json={"results": [_work(d) for d in order]})

    samples = [{"id": "a", "text": "first claim", "source_doi": "10.1/found"},
               {"id": "b", "text": "second claim", "source_doi": "10.1/found"},
               {"id": "c", "text": "no source recorded"}]
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        rows = await run_retrieval(client, samples)
    assert [r["rank"] for r in rows] == [2, None]  # the sample with no source_doi is skipped
    assert seen[0] == ("first claim", "has_abstract:true,is_retracted:false")


def test_summary_counts_hits_at_3_and_at_the_widest_cut():
    rows = [{"id": "a", "rank": 1}, {"id": "b", "rank": 3}, {"id": "c", "rank": 5}, {"id": "d", "rank": None}]
    s = summarize(rows)
    assert s["n"] == 4 and s["at1"] == 1 and s["at3"] == 2 and s["at6"] == 3 and s["missed"] == ["d"]


def test_report_names_the_misses_and_the_headline_rate():
    text = retrieval_report([{"id": "a", "rank": 2}, {"id": "b", "rank": None}])
    assert "found in the top 3: 1/2 (50%)" in text and "not found in the top 10: b" in text
