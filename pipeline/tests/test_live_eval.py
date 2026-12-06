"""The live_eval script, run against the in-process app with a fake Claude and registries."""

from __future__ import annotations

import json

import httpx
import pytest

from topple_pipeline import live_eval
from topple_pipeline.live_eval import check_expectations, load_samples, report, run, save_sample

from test_claims import LiveWorld, TEXT, make_app, _fast  # noqa: F401 - _fast is an autouse fixture


async def test_runs_samples_and_reports_time_cost_verdicts_and_expectations(tmp_path):
    samples = [{"id": "s1", "note": "two claims", "text": TEXT,
                "expect": {"AI tutoring": "supported", "Studies show": "unsupported", "nowhere": "shaky"}}]
    async with make_app(tmp_path, LiveWorld()) as client:
        outcomes = await run(client, samples)
    o = outcomes[0]
    assert o.ok and len(o.claims) == 2 and o.seconds is not None and o.cost_usd is not None
    text = report(samples, outcomes)
    assert "[s1]" in text and "2 claim(s)" in text and "(two claims)" in text
    assert "supported   AI tutoring improves exam scores" in text
    assert 'searched "treatment outcomes adults"' in text and "1 cited" in text and "2 found" in text
    assert 'ok   expected supported for "AI tutoring"' in text
    assert 'MISS expected unsupported for "Studies show", got supported' in text
    assert 'got no matching claim' in text
    assert text.splitlines()[-1].startswith("1/1 checks ran") and "expectations met 1/3" in text


def test_report_flags_figures_not_found():
    claims = [{"text": "Scores rose 45%.", "verdict": "supported", "origins": {"c1f1": "found"},
               "numbers": {"status": "unconfirmed", "figures": [{"text": "45%", "found_in": []}]}},
              {"text": "Fell 10%.", "verdict": "supported", "origins": {},
               "numbers": {"status": "confirmed", "figures": [{"text": "10%", "found_in": ["c2f1"]}]}}]
    o = live_eval.Outcome("s", True, 1.0, 0.01, claims)
    text = report([{"id": "s", "text": "x"}], [o])
    assert "FIGURE NOT FOUND in any backing abstract: 45%" in text and "figures confirmed: 10%" in text


async def test_a_failed_check_is_reported_not_raised(tmp_path):
    async with make_app(tmp_path, LiveWorld({"nope": 1})) as client:
        outcomes = await run(client, [{"id": "bad", "text": TEXT}])
    assert not outcomes[0].ok and "HTTP 502" in outcomes[0].error
    assert "[bad] FAILED: HTTP 502: Couldn't pick out the claims" in report([{"id": "bad", "text": TEXT}], outcomes)


async def test_unreachable_server():
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda r: (_ for _ in ()).throw(httpx.ConnectError("x"))),
                               base_url="http://nowhere")
    async with client:
        o = (await run(client, [{"id": "x", "text": "t"}]))[0]
    assert not o.ok and "couldn't reach the server" in o.error


async def test_save_sample_writes_what_the_extension_reads(tmp_path):
    sample = {"id": "s1", "text": TEXT}
    async with make_app(tmp_path, LiveWorld()) as client:
        o = (await run(client, [sample]))[0]
    path = tmp_path / "sample.json"
    save_sample(path, sample, o)
    data = json.loads(path.read_text())
    assert data["text"] == TEXT and data["illustrative"] is False
    assert [c["id"] for c in data["result"]["claims"]] == ["c1", "c2"]


def test_sends_own_key_only_when_set(monkeypatch):
    monkeypatch.delenv("TOPPLE_KEY", raising=False)
    assert live_eval._headers() == {}
    monkeypatch.setenv("TOPPLE_KEY", " sk-me ")
    assert live_eval._headers() == {"X-Topple-Provider": "anthropic", "X-Topple-Key": "sk-me"}


def test_expectations_match_by_substring_case_insensitively():
    claims = [{"text": "Coffee raises risk.", "verdict": "shaky"}]
    assert check_expectations({"expect": {"coffee": "shaky", "tea": "supported"}}, claims) == [
        ("coffee", "shaky", "shaky"), ("tea", "supported", None)]


def test_bundled_samples_are_valid():
    samples = load_samples(live_eval.DEFAULT_SAMPLES)
    assert len({s["id"] for s in samples}) == len(samples) >= 3
    assert all(len(s["text"]) <= 5000 for s in samples)


@pytest.mark.parametrize("content, message", [
    ("{}", "must be a JSON list"),
    ('[{"id": 1, "text": "x"}]', "needs a string id and text"),
    ('[{"id": "a", "text": "x", "expect": {"x": "true"}}]', "expect maps"),
])
def test_bad_samples_are_refused(tmp_path, content, message):
    p = tmp_path / "s.json"
    p.write_text(content)
    with pytest.raises(ValueError, match=message):
        load_samples(p)


def test_main_usage_errors(tmp_path, capsys):
    assert live_eval.main(["--samples", str(tmp_path / "missing.json")]) == 2
    assert live_eval.main(["--only", "no-such-id"]) == 2
    assert "No sample with id no-such-id" in capsys.readouterr().err


def test_summary_block_reports_accuracy_error_rates_latency_and_invariants():
    from topple_pipeline.live_eval import summary
    ok = live_eval.Outcome("a", True, 2.0, 0.02, [{"id": "c1", "text": "A.", "span": [0, 2], "verdict": "supported", "score": 1}],
                           met=[("A.", "unsupported", "supported")])
    bad = live_eval.Outcome("b", True, 4.0, 0.04, [{"id": "c1", "text": "Z.", "span": [0, 2], "verdict": "supported", "score": 1}],
                            met=[("Z.", "supported", "supported")])
    text = summary([{"id": "a", "text": "A. x"}, {"id": "b", "text": "B. x"}], [[ok, bad]])
    assert "accuracy 1/2" in text and "wrongly supported 1/1" in text and "wrongly unsupported 0/1" in text
    assert "p50 3.0 s" in text and "mean $0.030" in text
    assert "INVARIANT b: c1: span [0, 2] does not select the claim" in text


def test_summary_reports_repeat_flips():
    from topple_pipeline.live_eval import summary
    mk = lambda got: live_eval.Outcome("a", True, 1.0, 0.01, [], met=[("x", "supported", got)])
    text = summary([{"id": "a", "text": "t"}], [[mk("supported")], [mk("shaky")]])
    assert "verdict changed between repeats for 1/1 samples: a" in text


def test_edges_flag_builds_samples_from_the_labelled_file(tmp_path):
    f = tmp_path / "edges.jsonl"
    f.write_text('{"claim": "Drug A cut deaths.", "doi": "10.1/a", "label": "supported"}\n', encoding="utf-8")
    s = live_eval.samples_from_edges(f, limit=None)
    assert s[0]["expect"] == {"Drug A cut deaths.": "supported"}
