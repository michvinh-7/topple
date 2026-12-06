import pdfs
import pytest

from topple_pipeline.parse import ParseError, parse_pdf, parse_text


def test_parse_pdf_pages_text_and_title():
    doc = parse_pdf(pdfs.build_pdf())
    assert doc.title == pdfs.TITLE
    assert len(doc.pages) == 2
    assert "[page" not in doc.pages[0]
    assert "sparse attention" in doc.pages[0].lower()
    assert "References" in doc.pages[1]
    assert doc.text.startswith("[page 1]\n\n")
    assert "\n\n[page 2]\n\n" in doc.text
    assert doc.text == f"[page 1]\n\n{doc.pages[0]}\n\n[page 2]\n\n{doc.pages[1]}"
    assert {s.page for s in doc.spans} == {1, 2}
    assert any(s.size == 20 for s in doc.spans)


def test_metadata_title_preferred_unless_filename():
    assert parse_pdf(pdfs.build_pdf(metadata_title="Real Title")).title == "Real Title"
    assert parse_pdf(pdfs.build_pdf(metadata_title="paper_final.PDF")).title == pdfs.TITLE


def test_empty_pdf_raises():
    with pytest.raises(ParseError, match="Couldn't read any text from this PDF"):
        parse_pdf(pdfs.empty_pdf())


def test_not_a_pdf_raises():
    with pytest.raises(ParseError, match="Couldn't read this file as a PDF"):
        parse_pdf(b"this is definitely not a pdf")


def test_text_limit_applies_to_text_and_pdf():
    with pytest.raises(ParseError, match="Paper is too long"):
        parse_text("a" * 200_001)
    with pytest.raises(ParseError, match="Paper is too long"):
        parse_pdf(pdfs.long_pdf())


def test_parse_text_basic():
    doc = parse_text("My Paper Title\n\nBody text here.")
    assert doc.pages == ["My Paper Title\n\nBody text here."]
    assert doc.spans == []
    assert doc.title == "My Paper Title"
    assert doc.text == "[page 1]\n\nMy Paper Title\n\nBody text here."


def test_parse_text_long_first_line_has_no_title_and_blank_raises():
    assert parse_text("x" * 121).title is None
    with pytest.raises(ParseError, match="Couldn't read any text"):
        parse_text("   \n ")


@pytest.mark.parametrize("junk", ["output", "Untitled", "untitled-2", "Document1", "New Document", "Microsoft Word - Document1"])
def test_a_placeholder_metadata_title_gives_way_to_the_heading_on_the_page(junk):
    assert parse_pdf(pdfs.build_pdf(metadata_title=junk)).title == pdfs.TITLE


@pytest.mark.parametrize("real", ["Output gaps in the euro area", "Document retrieval at scale"])
def test_a_real_title_starting_with_such_a_word_is_kept(real):
    assert parse_pdf(pdfs.build_pdf(metadata_title=real)).title == real
