"""Extraction sometimes records only the references its claims cite. When the paper numbers its list,
the count is known, and a short answer must not become a result that silently skips most sources."""

import pytest

from topple_pipeline.extract import ExtractError, numbered_references
from topple_pipeline.parse import ParsedDoc

from test_extract import answer, run


def entry(n, mark="{n}."):
    return f"\t{mark.format(n=n)}\t\nAuthor{n} A. A study of thing {n}. J Things. {1990 + n % 30};{n}:1-9.\n"


def paper(count, mark="{n}.", heading="References", tail=""):
    text = f"[page 1]\n\nWe studied things [1].\n{heading}\n" + "".join(entry(n, mark) for n in range(1, count + 1)) + tail
    return ParsedDoc(text=text, pages=[text])


def extractions(seen):
    return [body for body in seen if body["tools"][0]["name"] == "record_structure"]


def listing(count):
    return answer(references=[{"key": f"R{n}", "raw": f"Author{n} A. 2001.", "kind": "journal_article"}
                              for n in range(1, count + 1)])


@pytest.mark.parametrize("mark,heading", [("{n}.", "References"), ("[{n}]", "REFERENCES"), ("{n}.", "7. Bibliography")])
def test_a_numbered_list_is_counted(mark, heading):
    assert numbered_references(paper(24, mark, heading).text) == 24


def test_numbers_that_are_not_the_next_entry_are_not_counted():
    stray = "Publisher's note\n 99. \nAddendum 2020.\n1. \nFirst appendix item 2021.\n"
    assert numbered_references(paper(24, tail=stray).text) == 24


@pytest.mark.parametrize("text", [
    "[page 1]\n\nNo list here.\n1. First step in 2020.\n",
    "[page 1]\n\nReferences\nSmith J (2019) Foo. J Bar.\nDoe A (2020) Baz.\n",
    # an author-year list followed by a numbered appendix
    "[page 1]\n\nReferences\n" + "Smith J (2019) A long enough reference about foo. J Bar.\n" * 20
    + "".join(entry(n) for n in range(1, 31)),
    "[page 1]\n\nReferences\n" + "".join(f"{n}. Do you agree with item {n}?\n" for n in range(1, 31)),
], ids=["no heading", "author-year", "numbered appendix", "numbered list without years"])
def test_no_count_when_the_list_is_not_numbered(text):
    assert numbered_references(text) is None


def test_a_few_entries_are_too_little_to_judge():
    assert numbered_references(paper(6).text) is None


async def test_a_short_answer_is_asked_again_with_the_count():
    s, calls = await run([listing(5), listing(24)], doc=paper(24))
    seen = extractions(calls)
    assert len(s.references) == 24 and len(seen) == 2
    again = seen[1]["messages"][0]["content"]
    assert "24 entries" in str(again) and "24 entries" not in str(seen[0]["messages"][0]["content"])


async def test_two_short_answers_fail_the_run():
    with pytest.raises(ExtractError, match="whole reference list"):
        await run([listing(5)], doc=paper(24))


async def test_a_list_past_the_limit_says_so():
    with pytest.raises(ExtractError, match="more than 60 references"):
        await run([listing(12)], doc=paper(80))


@pytest.mark.parametrize("got", [24, 23, 22])
async def test_a_nearly_complete_answer_is_accepted(got):
    s, seen = await run([listing(got)], doc=paper(24))
    assert len(s.references) == got and len(extractions(seen)) == 1
