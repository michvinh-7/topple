"""POST /claims/passage: grade one claim against text the reader pasted."""

from __future__ import annotations

import json

import httpx
import pytest

from topple_pipeline import api as api_mod
from topple_pipeline import http
from topple_pipeline.api import create_app
from topple_pipeline.config import Settings
from topple_pipeline.store import Store

from fakes import World

CLAIM = "AI tutoring improves exam scores in adults."
PASSAGE = "In our randomised trial, AI tutoring raised the exam scores of adult learners."


class PassageWorld(World):
    def __init__(self, answer: dict | None = None, status: int = 200):
        super().__init__(None)
        self.answer = answer or {"verdict": "supported", "quote": PASSAGE, "reason": "Stated."}
        self.status = status
        self.prompts: list[str] = []
        self.keys: list[str] = []

    async def handle(self, request: httpx.Request) -> httpx.Response:
        if request.url.host != "api.anthropic.com":
            raise AssertionError(f"unexpected call to {request.url.host}")
        body = json.loads(request.content)
        self.prompts.append(body["messages"][0]["content"])
        self.keys.append(request.headers.get("x-api-key", ""))
        if self.status != 200:
            return httpx.Response(self.status, json={"error": {"type": "invalid_request_error", "message": "no"}})
        return httpx.Response(200, json={
            "stop_reason": "tool_use",
            "content": [{"type": "tool_use", "id": "t", "name": "grade_support", "input": self.answer}],
            "usage": {"input_tokens": 10, "output_tokens": 5},
        })


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(http, "RETRY_DELAY", 0)


def make_app(tmp_path, world, api_key: str | None = "sk-test", cap: float = 10.0, store: Store | None = None):
    settings = Settings(database_url="sqlite:///:memory:", anthropic_api_key=api_key, upload_dir=str(tmp_path / "up"),
                        allowed_origins=["http://localhost:3000"], daily_spend_cap_usd=cap)
    app = create_app(settings, store or Store(settings.database_url), world.client(), pdf_client=world.client())
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t")


async def post(c, claim=CLAIM, passage=PASSAGE, **kw):
    return await c.post("/claims/passage", json={"claim": claim, "passage": passage}, **kw)


async def test_the_passage_is_graded_and_the_quote_comes_back(tmp_path):
    world = PassageWorld()
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert r.status_code == 200, r.text
    assert r.json() == {"verdict": "supported", "quote": PASSAGE, "reason": "Stated."}
    assert CLAIM in world.prompts[0] and PASSAGE in world.prompts[0]


async def test_a_quote_that_is_not_in_the_passage_cannot_verify(tmp_path):
    world = PassageWorld({"verdict": "supported", "quote": "A sentence nobody ever pasted here.", "reason": "x"})
    async with make_app(tmp_path, world) as c:
        r = await post(c)
    assert (r.json()["verdict"], r.json()["quote"]) == ("cant_verify", None)


async def test_the_readers_text_is_never_cached(tmp_path):
    world = PassageWorld()
    store = Store("sqlite:///:memory:")
    writes = []
    store.cache_put = lambda *a, **k: writes.append(a)
    async with make_app(tmp_path, world, store=store) as c:
        await post(c)
        await post(c)
    assert len(world.prompts) == 2 and writes == []


async def test_a_percentage_only_contradiction_is_softened_for_an_excerpt(tmp_path):
    passage = "Five year survival in this cohort of patients was 22% overall."
    world = PassageWorld({"verdict": "contradicted", "quote": passage, "reason": "x"})
    async with make_app(tmp_path, world) as c:
        r = await post(c, "The five year survival rate is 15%.", passage)
    assert r.json()["verdict"] == "cant_verify"
    assert r.json()["reason"].startswith("Only an excerpt was read")


async def test_without_any_key_it_is_unavailable(tmp_path):
    world = PassageWorld()
    async with make_app(tmp_path, world, api_key=None) as c:
        r = await post(c)
    assert r.status_code == 503 and world.prompts == []


async def test_the_daily_cap_stops_the_sites_key_but_not_the_readers(tmp_path):
    world = PassageWorld()
    async with make_app(tmp_path, world, cap=0.0) as c:
        refused = await post(c)
        own = await post(c, headers={"X-Topple-Provider": "anthropic", "X-Topple-Key": "sk-readers-own"})
    assert refused.status_code == 503 and own.status_code == 200
    assert world.keys == ["sk-readers-own"]


@pytest.mark.parametrize("body,status", [
    ({"claim": CLAIM}, 400),
    ({"claim": CLAIM, "passage": "  "}, 400),
    ({"passage": PASSAGE}, 400),
    ({"claim": CLAIM, "passage": "x" * 6001}, 413),
    ({"claim": "x" * 2001, "passage": PASSAGE}, 413),
])
async def test_bad_requests_never_reach_claude(tmp_path, body, status):
    world = PassageWorld()
    async with make_app(tmp_path, world) as c:
        r = await c.post("/claims/passage", json=body)
    assert r.status_code == status and world.prompts == []


async def test_only_json_is_accepted(tmp_path):
    async with make_app(tmp_path, PassageWorld()) as c:
        r = await c.post("/claims/passage", data={"claim": CLAIM, "passage": PASSAGE})
    assert r.status_code == 415


async def test_each_visitor_has_an_hourly_limit(tmp_path, monkeypatch):
    monkeypatch.setattr(api_mod, "PASSAGE_RATE_LIMIT", 2)
    world = PassageWorld()
    async with make_app(tmp_path, world) as c:
        codes = [(await post(c)).status_code for _ in range(3)]
    assert codes == [200, 200, 429] and len(world.prompts) == 2


async def test_a_failed_call_is_an_error_not_a_verdict(tmp_path):
    async with make_app(tmp_path, PassageWorld(status=400)) as c:
        r = await post(c)
    assert r.status_code == 502
