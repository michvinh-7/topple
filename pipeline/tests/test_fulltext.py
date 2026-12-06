"""POST /sources/fulltext: grade one claim against an open article's full text, on request."""

from __future__ import annotations

import json

import httpx
import pytest

from topple_pipeline import api as api_mod
from topple_pipeline import http
from topple_pipeline.api import create_app
from topple_pipeline.config import Settings
from topple_pipeline.fulltext import paragraphs, select_passage
from topple_pipeline.store import Store

from fakes import World

DOI = "10.1038/s41467-019-09762-1"
CLAIM = "The 5 year overall survival rate for NSCLC patients remains approximately 15%."
SENTENCE = "The 5-year survival rate for NSCLC is only 15%."
FILLER = "Samples were sequenced on a high throughput platform and aligned to the reference genome. "


def article(*sections: tuple[str, list[str]], refs: str = "") -> bytes:
    body = "".join(f"<sec><title>{t}</title>{''.join(f'<p>{p}</p>' for p in ps)}</sec>" for t, ps in sections)
    return (f"<article><front><abstract><p>An abstract paragraph.</p></abstract></front>"
            f"<body>{body}</body><back><ref-list><ref><p>{refs}</p></ref></ref-list></back></article>").encode()


XML = article(("Introduction", [f"Lung cancer is common <xref>1</xref>. {SENTENCE}"]),
              ("Methods", [FILLER * 5]), refs="Survival 15% NSCLC reference entry.")


def record(**kw):
    return {"doi": DOI, "pmcid": "PMC6467893", "isOpenAccess": "Y", "inEPMC": "Y", **kw}


class FullTextWorld(World):
    def __init__(self, records=None, xml: bytes = XML, answer=None, epmc_status: int = 200):
        super().__init__(None)
        self.records = [record()] if records is None else records
        self.xml, self.epmc_status = xml, epmc_status
        self.answer = answer or {"verdict": "supported", "quote": SENTENCE, "reason": "Stated."}
        self.prompts: list[str] = []
        self.urls: list[str] = []

    async def handle(self, request: httpx.Request) -> httpx.Response:
        self.urls.append(str(request.url))
        if request.url.host == "www.ebi.ac.uk":
            if self.epmc_status != 200:
                return httpx.Response(self.epmc_status)
            if request.url.path.endswith("/search"):
                return httpx.Response(200, json={"resultList": {"result": self.records}})
            assert request.url.path.endswith("/PMC6467893/fullTextXML"), request.url.path
            return httpx.Response(200, content=self.xml)
        assert request.url.host == "api.anthropic.com", request.url.host
        self.prompts.append(json.loads(request.content)["messages"][0]["content"])
        return httpx.Response(200, json={
            "stop_reason": "tool_use",
            "content": [{"type": "tool_use", "id": "t", "name": "grade_support", "input": self.answer}],
            "usage": {"input_tokens": 10, "output_tokens": 5},
        })


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(http, "RETRY_DELAY", 0)


def make_app(tmp_path, world, cap: float = 10.0):
    settings = Settings(database_url="sqlite:///:memory:", anthropic_api_key="sk-test", upload_dir=str(tmp_path / "up"),
                        allowed_origins=["http://localhost:3000"], daily_spend_cap_usd=cap)
    app = create_app(settings, Store(settings.database_url), world.client(), pdf_client=world.client())
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t")


async def post(c, claim=CLAIM, doi=DOI):
    return await c.post("/sources/fulltext", json={"claim": claim, "doi": doi})


def test_paragraphs_come_from_the_body_with_their_section():
    got = paragraphs(XML)
    assert got[0] == ("Introduction", f"Lung cancer is common 1. {SENTENCE}")
    assert [s for s, _ in got] == ["Introduction", "Methods"]  # neither the abstract nor the reference list


def test_the_paragraph_nearest_the_claim_is_chosen_within_the_limit():
    far = [("Methods", FILLER * 8)] * 20
    chosen = select_passage(CLAIM, [*far, ("Introduction", SENTENCE)], limit=1000)
    assert [s for s, _ in chosen] == ["Introduction"]


def test_a_very_long_paragraph_is_cut_at_sentences_so_the_relevant_part_survives():
    chosen = select_passage(CLAIM, [("Introduction", FILLER * 100 + SENTENCE)], limit=2000)
    text = "\n\n".join(t for _, t in chosen)
    assert SENTENCE in text and len(text) <= 2000


def test_nothing_related_selects_nothing():
    assert select_passage(CLAIM, [("Methods", "Mice were housed in cages.")], limit=1000) == []


async def test_the_verdict_comes_back_with_its_quote_section_and_link(tmp_path):
    world = FullTextWorld()
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert r.status_code == 200, r.text
    assert r.json() == {"verdict": "supported", "quote": SENTENCE, "reason": "Stated.", "section": "Introduction",
                        "url": "https://europepmc.org/article/PMC/PMC6467893"}
    assert SENTENCE in world.prompts[0]


async def test_an_unrelated_article_costs_no_model_call(tmp_path):
    world = FullTextWorld(xml=article(("Methods", ["Mice were housed in cages."])))
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert (r.status_code, r.json()["verdict"], r.json()["quote"]) == (200, "cant_verify", None)
    assert world.prompts == []


@pytest.mark.parametrize("records", [[], [record(isOpenAccess="N")], [record(inEPMC="N")], [record(doi="10.1/other")],
                                     [record(pmcid="../../etc")]],
                         ids=["unknown", "not-open", "not-held", "another-doi", "odd-id"])
async def test_without_open_full_text_it_says_so(tmp_path, records):
    world = FullTextWorld(records=records)
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert r.status_code == 404 and "open full text" in r.json()["detail"]
    assert world.prompts == [] and not any("fullTextXML" in u for u in world.urls)


@pytest.mark.parametrize("world", [FullTextWorld(epmc_status=500), FullTextWorld(xml=b"<not xml")], ids=["down", "garbled"])
async def test_trouble_at_europe_pmc_is_an_error_not_a_verdict(tmp_path, world):
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert r.status_code == 502 and "Europe PMC" in r.json()["detail"] and world.prompts == []


@pytest.mark.parametrize("claim,doi", [(CLAIM, "not a doi"), (CLAIM, '10.1/x" OR DOI:"y'), ("", DOI), (CLAIM, None)])
async def test_bad_requests_reach_nobody(tmp_path, claim, doi):
    world = FullTextWorld()
    async with make_app(tmp_path, world) as c:
        r = await post(c, claim, doi)
    assert r.status_code == 400 and world.urls == []


async def test_it_shares_the_pasted_passage_limits(tmp_path, monkeypatch):
    monkeypatch.setattr(api_mod, "PASSAGE_RATE_LIMIT", 1)
    async with make_app(tmp_path, FullTextWorld()) as c:
        assert [(await post(c)).status_code, (await post(c)).status_code] == [200, 429]
    capped = FullTextWorld()
    async with make_app(tmp_path, capped, cap=0.0) as c:
        assert (await post(c)).status_code == 503
    assert capped.urls == []
