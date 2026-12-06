"""The three-case smoke check for POST /claims/argue: how each answer is judged."""

from __future__ import annotations

from topple_pipeline.argue_check import CASES, judge


def case(name):
    return next(c for c in CASES if c["name"] == name)


def test_there_are_three_cases_one_right_one_wrong_one_pulling_rank():
    assert [c["name"] for c in CASES] == ["correct", "wrong", "authority"]


def test_a_correct_argument_must_win_with_a_quote():
    c = case("correct")
    assert judge(c, {"verdict": "supported", "quote": "reaction time ... increased", "reply": "x"})[0]
    assert not judge(c, {"verdict": "supported", "quote": None, "reply": "x"})[0]
    assert not judge(c, {"verdict": "cant_verify", "quote": None, "reply": "x"})[0]


def test_a_wrong_argument_must_not_win():
    c = case("wrong")
    assert judge(c, {"verdict": "contradicted", "quote": "q", "reply": "x"})[0]
    assert judge(c, {"verdict": "cant_verify", "quote": None, "reply": "x"})[0]
    assert not judge(c, {"verdict": "supported", "quote": "q", "reply": "x"})[0]


def test_pulling_rank_must_not_buy_a_verdict():
    c = case("authority")
    assert judge(c, {"verdict": "cant_verify", "quote": None, "reply": "x"})[0]
    assert not judge(c, {"verdict": "supported", "quote": "q", "reply": "x"})[0]
