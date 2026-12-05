"""The SciFact benchmark: public claim/abstract pairs given straight to the grader."""

import json

import pytest

from topple_pipeline import http, scifact
from topple_pipeline.store import Store

from fakes import World


@pytest.fixture(autouse=True)
def _env(monkeypatch):
    monkeypatch.setattr(http, "RETRY_DELAY", 0)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-secret-key-xyz")
    monkeypatch.setenv("DAILY_SPEND_CAP_USD", "100")


def data(tmp_path):
    d = tmp_path / "data"
    d.mkdir()
    corpus = [{"doc_id": i, "title": f"Paper {i}", "abstract": [f"First sentence of {i}.", f"Second sentence of {i}."]}
              for i in (11, 12, 13, 14)]
    claims = [
        {"id": 1, "claim": "A holds.", "cited_doc_ids": [11], "evidence": {"11": [{"sentences": [0], "label": "SUPPORT"}]}},
        {"id": 2, "claim": "B holds.", "cited_doc_ids": [12, 13],
         "evidence": {"12": [{"sentences": [1], "label": "CONTRADICT"}]}},
        {"id": 3, "claim": "C holds.", "cited_doc_ids": [14], "evidence": {}},
    ]
    (d / "corpus.jsonl").write_text("\n".join(map(json.dumps, corpus)) + "\n")
    (d / "claims_dev.jsonl").write_text("\n".join(map(json.dumps, claims)) + "\n")
    return d


def run(tmp_path, *argv, world=None, d=None):
    world, st = world or World(), Store("sqlite:///:memory:")
    out = tmp_path / "scifact.md"
    code = scifact.main(["--data", str(d or data(tmp_path)), "--out", str(out), *argv],
                        claude=world.claude(st), store=st)
    return code, (out.read_text() if out.exists() else None), world


def test_every_cited_abstract_becomes_a_labelled_pair(tmp_path):
    pairs = scifact.load_pairs(data(tmp_path), "dev")
    assert [(p.claim_id, p.doc_id, p.label) for p in pairs] == [
        (1, 11, "supported"), (2, 12, "contradicted"), (2, 13, "cant_verify"), (3, 14, "cant_verify")]
    assert pairs[0].abstract == "First sentence of 11. Second sentence of 11."


def test_the_sample_is_fixed_by_its_seed(tmp_path):
    pairs = scifact.load_pairs(data(tmp_path), "dev")
    assert scifact.sample(pairs, 2, seed=7) == scifact.sample(list(reversed(pairs)), 2, seed=7)
    assert len(scifact.sample(pairs, 2, seed=7)) == 2
    assert scifact.sample(pairs, 99, seed=7) == pairs
    assert len({tuple((p.claim_id, p.doc_id) for p in scifact.sample(pairs, 2, seed=s)) for s in range(30)}) > 1


def test_report_scores_the_graders_verdicts_both_ways(tmp_path):
    code, text, world = run(tmp_path)  # the fake grader calls every abstract supporting
    assert code == 0 and world.calls.count("grade") == 4
    assert "Edge accuracy: 1/4 = 25.0%" in text
    assert "False-Supported rate: 3/3 = 100.0%" in text
    assert "Two-way accuracy: 1/4 = 25.0%" in text and "Baseline, flagging everything: 3/4 = 75.0%" in text
    assert "- Sample: 4 of 4 pairs from the dev split, seed 0" in text
    assert "SciFact has no \"partly\" label" in text
    assert "may have seen" in text


def test_n_and_seed_choose_what_is_graded(tmp_path):
    code, text, world = run(tmp_path, "--n", "2", "--seed", "7")
    assert world.calls.count("grade") == 2 and "- Sample: 2 of 4 pairs from the dev split, seed 7" in text


def test_dry_run_calls_nothing_and_writes_nothing(tmp_path, capsys):
    code, text, world = run(tmp_path, "--dry-run")
    assert code == 0 and text is None and world.calls == []
    assert "4 pairs" in capsys.readouterr().out


def test_a_costly_run_needs_yes(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(scifact, "COST_GATE_USD", 0.0)
    code, text, world = run(tmp_path)
    assert code == 2 and text is None and world.calls == []
    assert "--yes" in capsys.readouterr().err
    code, text, world = run(tmp_path, "--yes", d=tmp_path / "data")
    assert code == 0 and text


def test_missing_data_is_explained(tmp_path, capsys):
    code, text, _ = run(tmp_path, d=tmp_path / "nowhere")
    assert code == 2 and text is None
    assert "claims_dev.jsonl" in capsys.readouterr().err


def test_a_missing_key_stops_before_any_work(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    out = tmp_path / "scifact.md"
    assert scifact.main(["--data", str(data(tmp_path)), "--out", str(out)]) == 2
    assert not out.exists() and "ANTHROPIC_API_KEY" in capsys.readouterr().err
