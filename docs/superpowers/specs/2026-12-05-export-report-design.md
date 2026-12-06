# Export report

Date: 5 Dec 2026. Status: built, awaiting review.

## Intent

A researcher needs to take a Topple result away: attach it to a review, keep it with notes, or show a co-author. The site had a thin server-side Markdown report for uploaded papers only. It left out conclusions that hold, gave no claim-by-claim evidence, had no PDF and did not exist for the example towers.

## What it does

An **Export** button under every tower, with two choices:

- **Download Markdown**: a `.md` file named after the paper.
- **Save as PDF**: the report is placed on the page and the browser's print dialog opens. The reader chooses "Save as PDF". The file name offered is the report's.

Both are built in the browser from the graph and scores on screen, so they match what the reader sees, including pulls and edits. A pulled or edited tower is headed "What-if: this is not the paper as checked".

Contents, in order: title, DOI, date, model; summary counts; the tower as a picture (PDF only); every conclusion with state and score; every claim with each source's verdict, quote and, when nothing could be verified, why; every source with status, DOI, notice link and the reference as printed; the changes made; limits.

## Approaches considered

| Approach | Why not |
|---|---|
| Browser, PDF through the print dialog (chosen) | Print dialog is one extra click; no new dependency; works for examples with no server. |
| Browser, PDF library | New dependency and hand-built page layout. |
| Server-built | The tower would have to be redrawn on the server and the examples aren't stored there. |

## Decisions

- Pure builder `web/lib/report.ts` makes one `Report` object; Markdown and the PDF sheet both render it, so they cannot disagree.
- Markdown escapes paper text the same way the server report does, so paper text cannot open a heading, list, link or tag.
- The PDF sheet uses fixed light colours and is mounted only after the first PDF request. On screen it is hidden; in print it is the only thing on the page.
- Export is disabled while a paper is still being checked.
- The old "Download report (Markdown)" link is removed. The server endpoint `/papers/{id}/report` stays for the Skill and the API.

## Limits

- The PDF depends on the browser's print dialog; the reader must choose "Save as PDF". Colours need background graphics, which the sheet requests.
- The tower picture shows at most two rows of sources, as on screen; the rest are named in the Sources section.
- Block labels in the picture are cut to fit. The full text is in the sections below it.
