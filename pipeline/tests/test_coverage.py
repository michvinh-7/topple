"""Extraction keeps only some of the sentences that cite something, and may trace borrowed data into one
conclusion and not the others. Code can find the sentences; a narrow second question can trace the data."""

import json

import httpx
import pytest

from topple_pipeline.claude import ClaudeClient, SpendMeter
from topple_pipeline.coverage import cited_sentences
from topple_pipeline.extract import extract_structure, to_graph_parts
from topple_pipeline.parse import ParsedDoc
from topple_pipeline.store import Store

REFS = "References\n" + "".join(f"\t{n}.\t\nAuthor{n} A. A study of thing {n}. J Things. 2001;{n}:1-9.\n"
                                for n in range(1, 13))
BODY = ("[page 1]\n\nIntroduction\nLung cancer is common [1]. Several groups saw bacteria in blood [2, 3]. "
        "We did our own work.\n\n[page 2]\n\nThe blood data was downloaded from Smith’s study [4], where "
        "genera were counted. Plasma cells predict better out-\ncomes [5–7]. See also [99].\n")


def doc(body=BODY):
    text = body + REFS
    return ParsedDoc(text=text, pages=[text])


def structure(claims, rests=(("C1", "central"),), conclusions=2):
    return {
        "title": "P",
        "references": [{"key": f"R{n}", "raw": f"Author{n} A. 2001.", "kind": "journal_article"}
                       for n in range(1, 13)],
        "claims": claims,
        "conclusions": [{"key": f"K{i}", "text": f"Finding {i}.",
                         "rests_on": [{"claim": c, "role": r} for c, r in (rests if i == 1 else ())]}
                        for i in range(1, conclusions + 1)],
    }


def claim(key, text, refs, role="context", page=1):
    return {"key": key, "text": text, "page": page, "kind": "cited",
            "cites": [{"ref": f"R{n}", "role": role} for n in refs]}


def make(**answers):
    """Fake Claude answering by tool name. A missing answer is an HTTP 500."""
    seen = []

    def handle(request):
        body = json.loads(request.content)
        name = body["tools"][0]["name"]
        seen.append((name, body["messages"][0]["content"]))
        if name not in answers:
            return httpx.Response(500)
        return httpx.Response(200, json={
            "stop_reason": "tool_use", "usage": {"input_tokens": 10, "output_tokens": 10},
            "content": [{"type": "tool_use", "id": "t", "name": name, "input": answers[name]}]})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handle), timeout=15.0)
    return ClaudeClient(client, "sk-ant-x", SpendMeter(Store("sqlite:///:memory:"), 100.0)), seen


async def run(d=None, **answers):
    claude, seen = make(**answers)
    return await extract_structure(claude, "claude-sonnet-5-5", d or doc()), seen


def names(seen):
    return [n for n, _ in seen]


def test_cited_sentences_are_found_with_their_numbers_and_pages():
    found = cited_sentences(doc().text, 12)
    assert [(s.refs, s.page) for s in found] == [((1,), 1), ((2, 3), 1), ((4,), 2), ((5, 6, 7), 2)]
    assert found[3].text == "Plasma cells predict better outcomes [5–7]."


@pytest.mark.parametrize("text,count", [(BODY, 12), ("[page 1]\n\nAs Smith (2019) showed.\n" + REFS, 12)])
def test_nothing_is_taken_from_the_reference_list(text, count):
    assert all("A study of thing" not in s.text for s in cited_sentences(text + REFS, count))


EVERY = [claim("C1", "Lung cancer is common.", [1]), claim("C2", "Several groups saw bacteria in blood.", [2, 3]),
         claim("C3", "The blood data was downloaded from Smith's study.", [4], page=2),
         claim("C4", "Plasma cells predict better outcomes.", [5, 6, 7], page=2)]


async def test_nothing_is_asked_when_every_cited_sentence_is_a_claim():
    _, seen = await run(record_structure=structure(EVERY, rests=()))
    assert names(seen) == ["record_structure"]


async def test_missing_sentences_are_asked_for_and_added_in_reading_order():
    added = {"claims": [
        {"sentence": 2, "text": "Several groups saw bacteria in blood.", "role": "context"},
        {"sentence": 4, "text": "Plasma cells predict better outcomes.", "role": "context"}]}
    s, seen = await run(record_structure=structure([EVERY[0], EVERY[2]], rests=()),
                        record_cited_sentences=added)
    assert names(seen) == ["record_structure", "record_cited_sentences"]
    asked = seen[1][1]
    assert "bacteria in blood [2, 3]" in asked and "outcomes [5–7]" in asked
    assert "S1." not in asked and "S3." not in asked  # those are recorded already
    assert [c.text.split()[0] for c in s.claims] == ["Lung", "Several", "The", "Plasma"]
    parts = to_graph_parts(s)
    assert sorted(i + 1 for i, cid, _ in parts.cite_links if cid == "clm_4") == [5, 6, 7]


async def test_an_added_claim_cannot_cite_outside_its_sentence_or_invent_one():
    added = {"claims": [
        {"sentence": 2, "text": "Several groups saw bacteria in blood.", "cites": [3, 9], "role": "context"},
        {"sentence": 4, "text": "Vaccines cure every known tumour entirely.", "role": "context"},
        {"sentence": 77, "text": "Antibiotics reverse ageing in healthy volunteers.", "role": "context"}]}
    s, _ = await run(record_structure=structure([EVERY[0], EVERY[2]], rests=()), record_cited_sentences=added)
    new = [c for c in s.claims if c.key not in ("C1", "C3")]
    assert [(c.text, c.cites) for c in new] == [("Several groups saw bacteria in blood.", [("R3", "context")])]


async def test_a_failed_follow_up_keeps_the_first_answer():
    s, seen = await run(record_structure=structure([EVERY[0]], rests=()))
    assert [c.key for c in s.claims] == ["C1"] and "record_cited_sentences" in names(seen)


async def test_borrowed_data_is_traced_into_the_conclusions_that_missed_it():
    claims = [*EVERY[:2], claim("C3", EVERY[2]["text"], [4], role="central", page=2), EVERY[3]]
    s, seen = await run(record_structure=structure(claims, rests=(("C3", "central"),), conclusions=3),
                        record_data_dependence={"links": [{"claim": "C3", "conclusion": "K2"},
                                                          {"claim": "C1", "conclusion": "K3"},
                                                          {"claim": "C3", "conclusion": "K9"}]})
    assert names(seen) == ["record_structure", "record_data_dependence"]
    assert [k.rests_on for k in s.conclusions] == [[("C3", "central")], [("C3", "central")], []]


async def test_data_dependence_is_not_asked_when_every_conclusion_has_it():
    claims = [claim("C1", EVERY[0]["text"], [1], role="central"), *EVERY[1:]]
    _, seen = await run(record_structure=structure(claims, conclusions=1))
    assert names(seen) == ["record_structure"]


async def test_a_failed_trace_keeps_the_first_answer():
    claims = [claim("C1", EVERY[0]["text"], [1], role="central"), *EVERY[1:]]
    s, _ = await run(record_structure=structure(claims))
    assert [k.rests_on for k in s.conclusions] == [[("C1", "central")], []]


@pytest.mark.parametrize("label", ["S2", "2", "s2.", " S2 ", "Several groups saw bacteria in blood."],
                         ids=["S-number", "digits", "lower with stop", "padded", "the sentence itself"])
async def test_a_sentence_is_recognised_however_it_is_labelled(label):
    added = {"claims": [{"sentence": label, "text": "Several groups saw bacteria in blood [2, 3].",
                         "cites": [2, 3], "role": "context"}]}
    s, _ = await run(record_structure=structure([EVERY[0], EVERY[2], EVERY[3]], rests=()),
                     record_cited_sentences=added)
    new = [c for c in s.claims if c.key.startswith("added")]
    assert [c.cites for c in new] == [[("R2", "context"), ("R3", "context")]]
    assert new[0].text == "Several groups saw bacteria in blood."  # the numbers are the links, as elsewhere


async def test_rejected_answers_are_counted_in_the_log(caplog):
    added = {"claims": [{"sentence": "S99", "text": "Vaccines cure every known tumour.", "role": "context"}]}
    await run(record_structure=structure([EVERY[0], EVERY[2]], rests=()), record_cited_sentences=added)
    assert "covered 0 (1 items, matches no sentence: 1)" in caplog.text


@pytest.mark.parametrize("item", [
    {"sentence": "Sentence 2", "role": "context"},
    {"sentence": "S2: Several groups saw", "role": "context"},
    {"sentence": 1, "role": "context"},  # numbered by position in the answer, not by the label sent
    {"id": 2, "role": "context"},
    {"sentence": "S2"},
    {"sentence": "S2", "role": "cited"},
], ids=["spelled out", "label and words", "renumbered", "other key", "no role", "unknown role"])
async def test_the_claims_own_words_find_its_sentence_when_the_rest_is_odd(item):
    added = {"claims": [{**item, "text": "Several groups saw bacteria in blood."}]}
    s, _ = await run(record_structure=structure([EVERY[0], EVERY[2], EVERY[3]], rests=()),
                     record_cited_sentences=added)
    assert [c.cites for c in s.claims if c.key.startswith("added")] == [[("R2", "context"), ("R3", "context")]]


def answers_in_turn(first_structure, *follow_ups):
    seen, queue = [], list(follow_ups)

    def handle(request):
        body = json.loads(request.content)
        name = body["tools"][0]["name"]
        seen.append((name, body["messages"][0]["content"]))
        given = first_structure if name == "record_structure" else (queue.pop(0) if queue else {"claims": []})
        return httpx.Response(200, json={
            "stop_reason": "tool_use", "usage": {"input_tokens": 10, "output_tokens": 10},
            "content": [{"type": "tool_use", "id": "t", "name": name, "input": given}]})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handle), timeout=15.0)
    return ClaudeClient(client, "sk-ant-x", SpendMeter(Store("sqlite:///:memory:"), 100.0)), seen


GOOD = {"claims": [{"sentence": 2, "text": "Several groups saw bacteria in blood.", "role": "context"},
                   {"sentence": 4, "text": "Plasma cells predict better outcomes.", "role": "context"}]}


@pytest.mark.parametrize("bad", [{"claims": [{"sentence": 2}, {"sentence": 4}]}, {"claims": "none"}, {}],
                         ids=["unusable items", "not a list", "nothing"])
async def test_a_mostly_unusable_answer_is_asked_for_once_more(bad):
    claude, seen = answers_in_turn(structure([EVERY[0], EVERY[2]], rests=()), bad, GOOD)
    s = await extract_structure(claude, "claude-sonnet-5-5", doc())
    assert names(seen).count("record_cited_sentences") == 2 and len(s.claims) == 4


async def test_it_is_not_asked_a_third_time():
    claude, seen = answers_in_turn(structure([EVERY[0], EVERY[2]], rests=()))
    s = await extract_structure(claude, "claude-sonnet-5-5", doc())
    assert names(seen).count("record_cited_sentences") == 2 and len(s.claims) == 2


@pytest.mark.parametrize("bad,why", [
    ({"claims": [{"sentence": 2, "role": "context"}]}, "no text: 1"),
    ({"claims": [{"sentence": 2, "text": "Vaccines cure every known tumour."}]}, "matches no sentence: 1"),
    ({"claims": "none"}, "claims is a str"),
])
async def test_the_log_says_why_without_quoting_the_paper(bad, why, caplog):
    claude, _ = answers_in_turn(structure([EVERY[0], EVERY[2]], rests=()), bad)
    await extract_structure(claude, "claude-sonnet-5-5", doc())
    assert why in caplog.text and "tumour" not in caplog.text
