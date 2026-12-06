# Who Topple is for: user stories

Written 5 Dec 2026 to decide what to add before the 7 Dec deadline and after it. The stories for the Chrome extension are in [user-stories-live.md](user-stories-live.md). These are hypotheses from how people check sources, not findings from interviews. Nobody outside the team has used Topple on their own work yet, so the first job after submission is to put it in front of two or three people from the first group below.

## What Topple does today (so stories can be judged against it)

- Takes a PDF, pasted text or a DOI. Reads the reference list and the claims that cite it.
- Looks every reference up in OpenAlex, Crossref and PubMed. Checks retractions and corrections.
- Grades each claim against the source's **abstract**; a verdict needs a word-for-word quote. Open full text and pasted passages can be checked one link at a time.
- Shows a tower; pulling a source shows what falls. Edits and notes are logged. Exports to Markdown and PDF.
- Does not check web pages, books without a registry record, or a paper's own experiments. Papers are kept for 7 days.

## Stories

### 1. Researchers

| # | Story | Today | Gap |
|---|---|---|---|
| R1 | As a **peer reviewer**, I want to know if a manuscript leans on a retracted or shaky source, so that I can say so in my review. | Works. Upload the PDF; the tower shows it. | Needs something to attach to a review: **export (built)**. |
| R2 | As a **PhD student writing a literature review**, I want to check that the papers I cite say what I claim, so that I'm not repeating someone else's misreading. | Partly. Needs my draft as a PDF, and a claim-by-claim check from abstracts. | Pasting just a paragraph and its references; a Word/Google Docs route. |
| R3 | As an **author about to submit**, I want to scan my own reference list for retractions and typos in DOIs, so that a reviewer doesn't find them first. | Works, but only through a full paper run that costs model credits. | A **reference-list-only scan** (paste references or BibTeX): free to run, no grading. |
| R4 | As a **systematic reviewer**, I want to screen dozens of included studies for retraction, so that my review doesn't include withdrawn work. | One paper at a time. | Batch of DOIs. Larger build. |
| R5 | As a **supervisor or co-author**, I want to open the result a colleague found, so that we can discuss the same tower. | A result link opens for anyone who has it, for 7 days. | A visible "Copy link" and a note on the 7 days. |
| R6 | As a **journal editor or research-integrity officer**, I want a record of what was checked and what was left unchecked, so that I can justify a decision. | The report lists limits and every override. | Needs honest labelling that scores are not a verdict on the paper: **in the report**. |

### 2. Other audiences

| # | Story | Today | Gap |
|---|---|---|---|
| J1 | As a **science journalist**, I want to see whether a study behind a story rests on a retracted source, so that I don't repeat it. | Works for a study's DOI or PDF. | Fast DOI path is there; plain-language headline is there on the examples. |
| S1 | As a **student**, I want to see why a source doesn't support a sentence, so that I learn to cite properly. | Works for journal sources; web pages are explained as unchecked. | Web and book sources are common in student work and aren't covered. |
| P1 | As a **policy or grant analyst**, I want to check the evidence behind a report, so that funding decisions rest on solid sources. | Partly. Reports cite web pages, books and grey literature. | Same gap as S1; the largest one. |
| L1 | As a **librarian teaching source evaluation**, I want a worked example showing a retraction toppling a paper, so that I can use it in class. | The two example towers. | A short "how to read this" is on the page. |

## Ranking what to add

Value is for the audiences above; effort is rough build time; "risk" is what could go wrong in the days left.

| Feature | Serves | Value | Effort | Risk | Call |
|---|---|---|---|---|---|
| Export to PDF and Markdown | R1 R5 R6 J1 | High | Done | Low | Built |
| "Copy link" with the 7-day note | R5 | Medium | Small | Low | Do before Monday |
| Reference-list-only scan (paste references or BibTeX) | R3 R4 R2 | High: a different, cheaper entry point for the main audience | Medium: reuses lookup and retraction steps; a new input and screen | Medium: new path to test | Best next feature; do only if time remains after the video |
| Plain-language "how to read this" under the tower | S1 L1 J1 | Medium | Small | Low | Optional |
| Batch of DOIs | R4 | Medium | Large (limits, cost) | High | After the hackathon |
| Fetch and grade web pages | S1 P1 | High but wide | Large; needs safeguards against fetching unsafe addresses | High | After the hackathon; not now |
| Alerts when a cited paper is later retracted | R3 R5 | High over time | Large (accounts, storage, email) | High | After the hackathon |

## Suggested next steps

1. Before Monday: "Copy link" with the 7-day note. Then record the video.
2. If there is time after the video: the reference-list-only scan.
3. After the deadline: show Topple to two or three reviewers or PhD students on a paper of their own, and let what they hit decide the order of the rest.
