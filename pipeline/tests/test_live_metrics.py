"""Scoring for the live eval: labelled edges become samples, outcomes become accuracy, error rates,
repeatability and latency numbers, and every response is checked for structural invariants."""

from __future__ import annotations

import pytest

from topple_pipeline.live_eval import Outcome, check_expectations
from topple_pipeline.live_metrics import (
    check_invariants, edges_to_samples, flip_rate, latency, score,
)

from test_claims import LiveWorld, TEXT, make_app, _fast  # noqa: F401
from topple_pipeline.live_eval import run


def test_edges_become_samples_with_mapped_expectations():
    rows = [{"claim": "Drug A cut deaths.", "doi": "10.1/a", "label": "supported"},
            {"claim": "Rates are 5%.", "doi": "10.1/b", "label": "partly"},
            {"claim": "It never works.", "doi": "10.1/c", "label": "contradicted"}]
    s = edges_to_samples(rows)
    assert [x["id"] for x in s] == ["edge-1", "edge-2", "edge-3"]
    assert "Drug A cut deaths." in s[0]["text"] and "10.1/a" in s[0]["text"]
    assert [list(x["expect"].values())[0] for x in s] == ["supported", "shaky", "unsupported"]
    assert list(s[0]["expect"])[0] in s[0]["text"]


def test_edges_limit_keeps_the_mix_of_labels():
    rows = [{"claim": f"c{i}", "doi": f"10.1/{i}", "label": lab}
            for i, lab in enumerate(["supported"] * 6 + ["partly"] * 6 + ["contradicted"] * 6)]
    labels = [list(x["expect"].values())[0] for x in edges_to_samples(rows, limit=6)]
    assert sorted(set(labels)) == ["shaky", "supported", "unsupported"]
    assert len(labels) == 6


def _o(id, pairs):
    return Outcome(id, True, 2.0, 0.02, [], met=[(n, w, g) for n, w, g in pairs])


def test_score_counts_accuracy_confusion_and_the_two_error_rates():
    outs = [_o("a", [("x", "supported", "supported"), ("y", "supported", "unsupported")]),
            _o("b", [("x", "unsupported", "supported"), ("y", "unsupported", "unsupported")]),
            _o("c", [("x", "shaky", "shaky"), ("y", "supported", None)])]
    m = score(outs)
    assert m["n"] == 6 and m["answered"] == 5 and m["no_match"] == 1
    assert m["correct"] == 3 and m["accuracy"] == pytest.approx(3 / 5)
    assert m["confusion"]["supported"]["unsupported"] == 1
    # wrongly "supported": claims that should not be, graded supported = 1 of 2 not-supported expectations
    assert m["false_supported_rate"] == pytest.approx(1 / 3)
    # wrongly "unsupported": expected supported, got unsupported = 1 of the 2 answered "supported" expectations
    assert m["false_unsupported_rate"] == pytest.approx(1 / 2)


def test_score_with_nothing_to_score_is_empty_not_a_crash():
    m = score([Outcome("a", False, error="HTTP 503")])
    assert m["n"] == 0 and m["accuracy"] is None and m["false_supported_rate"] is None


def test_latency_percentiles_and_cost():
    outs = [Outcome(str(i), True, float(i + 1), 0.01) for i in range(10)] + [Outcome("f", False, error="x")]
    L = latency(outs)
    assert L["p50"] == pytest.approx(5.5) and L["p95"] == pytest.approx(9.55)
    assert L["mean_cost"] == pytest.approx(0.01) and L["total_cost"] == pytest.approx(0.1)
    assert latency([])["p50"] is None


def test_flip_rate_counts_samples_whose_verdict_changed_between_repeats():
    r1 = [_o("a", [("x", "supported", "supported")]), _o("b", [("x", "shaky", "shaky")])]
    r2 = [_o("a", [("x", "supported", "supported")]), _o("b", [("x", "shaky", "unsupported")])]
    f = flip_rate([r1, r2])
    assert f["samples"] == 2 and f["flipped"] == ["b"] and f["rate"] == pytest.approx(0.5)
    assert flip_rate([r1])["rate"] is None  # one run can't flip


def test_invariants_pass_on_a_good_response():
    text = "Alpha is true. Beta is false."
    claims = [{"id": "c1", "text": "Alpha is true.", "span": [0, 14], "verdict": "supported", "score": 0.8}]
    assert check_invariants(text, claims) == []


@pytest.mark.parametrize("claim,needle", [
    ({"text": "Alpha is true.", "span": [3, 17], "verdict": "supported", "score": 0.5}, "span"),
    ({"text": "Alpha is true.", "span": [0, 14], "verdict": "great", "score": 0.5}, "verdict"),
    ({"text": "Alpha is true.", "span": [0, 14], "verdict": "supported", "score": 1.5}, "score"),
    ({"text": "Gamma holds.", "span": None, "verdict": "supported", "score": 0.5}, "not in the text"),
])
def test_invariants_name_each_violation(claim, needle):
    problems = check_invariants("Alpha is true. Beta is false.", [{"id": "c1", **claim}])
    assert any(needle in p for p in problems)


def test_invariants_cap_the_claim_count():
    claims = [{"id": f"c{i}", "text": f"t{i}", "span": None, "verdict": "unverified", "score": None} for i in range(7)]
    assert any("more than 6" in p for p in check_invariants("t0 t1 t2 t3 t4 t5 t6", claims))


async def test_the_real_pipeline_output_satisfies_the_invariants(tmp_path):
    async with make_app(tmp_path, LiveWorld()) as client:
        o = (await run(client, [{"id": "s", "text": TEXT}]))[0]
    assert check_invariants(TEXT, o.claims) == []
