"""Turning a registry's marked-up abstract into plain text must remove markup and nothing else."""

import pytest

from topple_pipeline.resolve import _jats_abstract


@pytest.mark.parametrize("raw", [
    "Carriage was longer (p < .001) but culture was negative. Eight died.<h4>Conclusion</h4>Safe.",
    "CRP changed (P <0.001). Stay was shorter (6.97 vs 9.93, P = 0.001).<h4>Conclusion</h4>Safe.",
    "Ages <years and BMI> 30 were excluded.",
    "Risk rose when x<y and z>w.",
])
def test_a_less_than_sign_never_swallows_the_text_after_it(raw):
    expected = raw.replace("<h4>Conclusion</h4>", " Conclusion ")
    assert _jats_abstract(raw) == expected


@pytest.mark.parametrize("raw,text", [
    ("<h4>Results</h4>Sleep helps.", "Results Sleep helps."),
    ("<jats:p>Sleep helps <jats:italic>memory</jats:italic>.</jats:p>", "Sleep helps memory ."),
    ('<jats:sec id="s1" sec-type="results"><jats:title>Results</jats:title></jats:sec>', "Results"),
    ('See <ext-link xlink:href="https://x.org/a?b=1" ext-link-type=\'uri\'>here</ext-link>.', "See here ."),
    ('A<br/>B<br />C<sup >2</sup >', "A B C 2"),
    ('<?xml version="1.0"?><!DOCTYPE p><!-- note > here -->Text.', "Text."),
    ("<mml:math display=\"inline\"><mml:mi>p</mml:mi><mml:mo>&lt;</mml:mo></mml:math>", "p <"),
])
def test_markup_is_still_removed(raw, text):
    assert _jats_abstract(raw) == text


def test_an_escaped_less_than_sign_survives():
    assert _jats_abstract("<p>p &lt; 0.05 and n &gt; 3</p>") == "p < 0.05 and n > 3"
