# Topple: status check

Written Sun 6 Dec 2026 as a hand-off for another Claude chat, and updated that evening after the redesign, the check and about pages and the grey-block passage check merged. Read this first, then the repo. Where this file and the repo disagree, the repo wins (the README's status table is dated 5 Dec and a few numbers have moved on).

Repo: https://github.com/michvinh-7/topple (public). Live site: https://topple-topaz.vercel.app. API: https://topple-pipeline.onrender.com.

**Deadline: SlayHacks 2026 submissions are due Mon 7 Dec 2026, 5:00 pm EST.** Aim to submit well before.

## 1. What Topple is

"Pull a bad source. Watch what falls." Topple turns a research paper into a tower: cited sources at the bottom, the claims that cite them in the middle, the paper's conclusions on top. It checks each source (does it exist, was it retracted or corrected, does its abstract say what the claim says) and passes damage upward by a weakest-link rule. Pull a weak source and you see which conclusions wobble or fall.

Scores test a paper's **sources**, not its own experiments. Only sources findable in research databases are checked; web pages, books without a registry record and grey literature are not.

There are three products in one repo:

1. **Paper tower** (web app + pipeline): upload a PDF, paste text or a DOI, or paste a bibliography.
2. **Topple Live** (Chrome extension): select text anywhere, get its claims checked against published abstracts.
3. **Argue this** (inside the tower): tell Topple what you think a source says and it re-reads the abstract with your reasoning.

## 2. Target audience

These are hypotheses from how people check sources. Nobody outside the team has used Topple on their own work yet. Full stories: `docs/user-stories.md` and `docs/user-stories-live.md`.

- **Researchers (primary):** peer reviewers, PhD students writing literature reviews, authors about to submit (scan their reference list), systematic reviewers, supervisors, research-integrity officers.
- **Others:** science journalists, students, policy and grant analysts (poorly served: they cite web pages), librarians teaching source evaluation.
- **Topple Live:** people who asked a chatbot for sources and want to know if the citations are real; students and writers drafting with AI; reviewers checking a manuscript paragraph.
- **For the hackathon:** judges, who must be able to try it in about a minute.

## 3. Tech stack

| Layer | Stack |
|---|---|
| Core engine | Python `topple_core` (`core/`) and the same engine in TypeScript `@topple/core` (`core-ts/`). Graph schema, weakest-link scoring, overrides, Markdown report. Parity-tested on shared fixture towers in `fixtures/towers/`. CI fails if the engines disagree or `contract/graph.schema.json` is stale. |
| Pipeline | Python 3.12+, FastAPI, uvicorn, httpx, PyMuPDF, pydantic. One module per stage in `pipeline/topple_pipeline/`. `topple` CLI. Docker image. SQLite locally, Supabase Postgres in production. |
| Web | Next.js 16, React 19, Tailwind 4, TypeScript, vitest + Testing Library. |
| Extension | Chrome MV3 "Topple Live" (`extension/`): side panel, context menu, Ctrl/Cmd+Shift+Y, built with `npm run pack -w extension` into `web/public/live/topple-live.zip`. |
| Models | `claude-sonnet-5-5` for extraction and public grading; `claude-opus-5-5` for the precomputed demo grading. Users can bring their own Anthropic or Gemini key. |
| Data sources | OpenAlex, Crossref, PubMed, Europe PMC (open-access full text), Retraction Watch data via Crossref. |
| Hosting | Web on Vercel (root dir `web`). API on Render from `render.yaml`, one instance (run locks and event bus are in memory). |
| CI | GitHub Actions: core, pipeline, pipeline-image, web, typescript, extension. |

Layout: `core/`, `core-ts/`, `contract/` (graph schema + `events.md`), `fixtures/`, `pipeline/`, `web/`, `extension/`, `eval/`, `docs/`, `render.yaml`.

## 4. Implemented functionality

### Pipeline (paper tower)
- **Parse:** PDF parsed in a memory- and CPU-limited child process (a hostile PDF fails alone). Cap: 200,000 characters, 300 pages. Pasted text and DOI input also work (`doi_input.py`).
- **Hidden-text scan** (`hidden.py`, `parse.py`): flags white, tiny, small-print sentences, off-page, paper-coloured-cover, metadata and instruction-like text; shown on the tower's foundation slab. Paper text is always treated as data, never instructions.
- **Extract:** Claude reads references, cited claims, the paper's own-data claims, conclusions.
- **Resolve:** OpenAlex, then Crossref, then PubMed. "Not found" needs positive evidence (dead DOI, or a journal article matching nothing); otherwise "unresolved" (hatched grey, never counted as failure).
- **Notices:** retracted / corrected / expression of concern from Crossref and Retraction Watch.
- **Grade:** each claim-source link graded from the **abstract**. Every verdict other than "can't verify" needs a quote that appears word for word in the source (`_verify`). When torn, the grader picks the weaker verdict (deliberate).
- **Score:** weakest link. Source health from databases, never the model: ok 1.0, corrected 0.7, concern 0.5, retracted 0.0, not found 0.0. Background sources can only dent a claim. "Can't verify" links are excluded from scoring.
- **Streaming:** live event stream so blocks appear as each check finishes.
- **Reference-list-only mode:** paste a bibliography or BibTeX; checks existence and retraction without reading claims or spending model credits.
- **Spend and abuse controls:** daily spend cap (default $10), per-run budget ($2), 3 new papers per visitor per hour, PDFs up to 20 MB and 60 references, concurrency limits, own-key bypass. Papers kept 7 days.

### API endpoints (`pipeline/topple_pipeline/api.py`)
`POST /papers`, `GET /papers/{id}/graph`, `/events`, `/report`, `POST /papers/{id}/pull`, `/override`, `GET /library`, `POST /library/{id}/open`, `POST /claims/check` (Topple Live), `POST /claims/passage`, `POST /claims/argue`, `POST /sources/fulltext`, `POST /settings/test`, `GET /healthz`.

### Web app (`web/`)
Tower with evidence cards and pull/restore; overrides (change verdict, central vs context, pin score with a reason, reclassify claim); **Ask Claude to adjust** (type an instruction, preview the proposal, accept); upload with live progress; **Check the full text** (Europe PMC open-access paragraphs); **Check a passage** (paste text); **Argue this**; export as Markdown or PDF via print dialog (lists every conclusion, claim, source, quote, change and the limits); Copy link with 7-day note; history; searchable library; bring-your-own-key settings; light/dark theme; phone layout; "how to read this" guide; trust page (`/trust`) stating what can and can't be trusted; `/live` page with the extension download; two real example towers on the home page (a retraction that topples every conclusion; a retracted study cited only as background, so the conclusion holds); the redesign and new pages listed below.

### Redesign and new pages (PRs #82 to #85, merged 6 Dec)
- **Home:** a two-weight headline, the tower on the first screen in a full-width stage (the colour key and tally fold into "How to read this tower"; Ask Claude is behind a button), the measured results as a blue band with large figures, a large-numeral "How it works", and a closing band that links to the check page. One entrance animation on the hero, hover transitions, all off under `prefers-reduced-motion`.
- **`/check`:** the upload form moved here from the home page, with the three steps and the limits line. The home hero, the link under the demo, the closing band and the header's **Check a paper** button all go to it.
- **`/about`:** why it exists, what is different, a flow diagram of the pipeline and stack that marks the two steps Claude does (`web/components/StackDiagram.tsx`), the measured results, where Claude is and isn't used, who it is for (says nobody outside the team has used it yet), credits.
- **`/trust`:** same look, with Measured results moved up into the blue band after the hero. The three headline figures are capped at 72 px so they never overlap.
- **Header:** About added to the nav; Check a paper shows everywhere except `/check`.
- **Tokens:** the blue band tokens (`--band*`) are in `web/app/globals.css` and must also be in `extension/static/panel.css` (a test holds them equal; the committed zip is rebuilt with `npm run pack -w extension`).

### Check a passage on grey blocks (PR #86, merged)
An **unresolved** source (hatched grey, no score) now has **Set its colour from a passage** on its card. The reader pastes text from the source and picks which claim it should back. Topple grades it with the existing `/claims/passage`, then suggests green (supported), yellow (partly) or removing it (contradicted or can't verify). The reader chooses any of the three. Green carries a tooltip and visible text: Topple can't confirm the source exists or wasn't retracted.
- Applying a colour adds a `pin` on the source (green 1.0, yellow 0.7, by `user`, reason starts "From a passage you pasted: “") plus a `set_verdict` on the graded link, so the claim moves too. A pin alone would not, because a healthy source's "can't verify" link is left out of scoring. Removing it is the existing Pull.
- Sources that were **not found** get no passage tool, only a note and Pull (a dead DOI is positive evidence).
- No change to `core/`, `core-ts/`, scoring or the pipeline. Code: `web/components/GreyPassage.tsx`, `web/lib/greyPassage.ts`. Overrides save to the server for uploaded papers, so a reload keeps them (checked by hand against a local API with the grading stubbed; the real model grading of this path was not run).

### Argue this (PR #79, merged)
Button on any source with a DOI. User argues; `grade_argument` re-reads the abstract with the argument wrapped as untrusted data. The verdict moves only if a verbatim quote backs it; insisting alone changes nothing. The override reason begins "From the abstract, after you argued: “". Shares the 20-per-hour re-check limit. Validated on the real model with three cases (correct argument, wrong argument, authority claim): all behaved. Run `python -m topple_pipeline.argue_check` to repeat it.

### Topple Live (`extension/`)
Select up to 5,000 characters, up to 6 claims. Each gets a verdict (supported / shaky / unsupported / couldn't verify), the deciding quote, and a mini tower. A named source is looked up and checked for retraction; a claim naming no source gets the top 3 OpenAlex hits as context (can wobble, can't fall). Figures such as "45%" absent from backing abstracts are flagged. Highlights claims on the page, never writes into editors. Keeps last 20 checks. **Copy results** button. Hosted-server default plus a ready-to-install zip on the site. Friendly messages for the hourly limit (30 checks/IP/hour) and spend cap. About $0.01 per check when the claim has a DOI.

### Evaluation (`eval/`, `pipeline/topple_pipeline/eval*.py`, `live_*.py`, `hidden_corpus.py`)
- **Retraction/fabrication** (435 references): 197/197 retractions caught, 0/228 clean papers wrongly flagged, 10/10 fabricated refs caught, 0/425 real refs wrongly "not found". Caveat: labels come from the same Crossref records Topple reads.
- **Claim grading:** SciFact dev set 339 pairs: 84.4% separation of "supported" from "needs review"; 1.0% not-supported claims wrongly passed (2/201); ~37% of supported claims flagged for review anyway (the cost of being cautious). Own labelled set (43 pairs): 83.7%, 3.8% wrongly passed (1/26).
- **Topple Live baseline** (30 human-labelled claims that each cite a DOI, $0.286): 21/30 accurate (70%); wrongly "supported" 1/17; wrongly "unsupported" 0/13; p50 6.2 s, p95 9.7 s. Of 9 misses: 4 by design (supported came back shaky), 3 abstract-only vs full-paper labels, 1 arguable label, 1 reasonable "partly". The uncited-claim path (the main real use) has **not** been scored yet.
- **Free retrieval check** on 24 uncited claims: searching the full sentence finds the source paper for 11/24. Hand-written keyword queries found all 13 misses, but that is an optimistic ceiling. Query quality is the biggest lever.
- **Hidden-text detection:** generated corpus of 40 PDFs (19 planted, 21 clean): 17/19 planted flagged, 3/21 clean flagged. Real arXiv papers: the first scanner raised 5 false alarms on 43; the fixed one raised 1 on 65 (0 on 22 never seen during tuning). Remaining gaps: paraphrased instructions; a sentence at 3.5-4 pt; broad phrases ("write a positive review", "do not mention", "if you are an AI") flag ordinary prose; papers over 200,000 characters cannot be scanned at all (9 of 74 real papers).
- Tooling: `topple eval`, `python -m topple_pipeline.live_eval` (`--edges`, `--limit`, `--repeat`, `--json`), `live_retrieval`, `scifact`, `hidden_corpus`; `TOPPLE_EVAL_UNCACHED=1` makes repeats honest.

### Test counts (latest runs)
pipeline 1190 passed, 4 skipped on 5 to 6 Dec (plus one new test since; a later local run had three DOI-fetch tests fail, see section 6); core 100; web 457 (50 files); extension 95; core-ts about 45 (older count). Commands: `cd pipeline && ../.venv/bin/python -m pytest -q -p no:cacheprovider`; `.venv/bin/python -m pytest -q -p no:cacheprovider core/tests`; `cd web && npx vitest run`, `npx tsc --noEmit -p .`, `npx eslint components app lib test`, `npm run build`; `cd extension && npx vitest run`. One known pre-existing lint error in `web/components/LivePaper.tsx`.

## 5. Current state of the repo (6 Dec, evening)

- `master` is at the merge of PR #86. PRs #81 (hidden-text eval), #82 (declutter), #83 to #85 (redesign, check page, about page, header) and #86 (grey-block passage check) are all merged. No PR is open. CI was green on #86.
- Still untracked and deliberately uncommitted: `.github/agents/`, `.github/hooks/`, `.github/skills/`, `eval/live/baseline.json` (undecided whether to publish) and `eval/results-edges.before.md`. `eval/hidden/` and `screenshots/` are git-ignored.
- **Not verified:** whether Render and Vercel have redeployed from the latest master. Vercel builds on merge; Render must be checked in its dashboard (the scanner fixes from #81 and anything else the API needs).
- Temporary worktree `/Users/MV/Desktop/topple-marker` can be deleted if it still exists.

## 6. Remaining tasks (priority order)

**Before the deadline**
1. **Confirm the deploys.** Render: a deploy at or after the latest master, `GET /healthz` ok, and `/claims/passage` works. Vercel: open the live site and click through the home page, `/check`, `/about`, `/trust` and `/live`.
2. **Smoke test the live site on the real server** (these cost a few cents): upload a short PDF or paste a DOI on `/check` and watch the tower build; open a grey (unresolved) source on a real result and try the new passage check; try Argue this on DOI `10.1007/s41105-017-0099-5`; "Check the full text" and "Save as PDF" in a real browser. The grey passage path has only been exercised with a stubbed grader.
3. **Record the demo video**, then set `DEMO_VIDEO_URL` in `web/lib/site.ts` (currently empty, so the hero's Watch the demo button is hidden). A suggested path: home hero, pull a source in the demo tower, `/check`, Topple Live, `/trust`.
4. **Look at the three failing tests** in `pipeline/tests/test_api.py` (`test_doi_run_fetches_pdf_and_streams_graph_with_doi` and two siblings: `FileExistsError` saving the fetched PDF). They failed identically with and without the latest changes in a local run on Python 3.15; CI passed. Likely a leftover directory or environment issue, but not confirmed.
5. Decide the three broad hidden-text phrases (narrow them or leave them; they flag ordinary prose) and whether to publish `eval/live/baseline.json`.
6. Final read of `/trust` and `/about` against the measurements. Publish counts ("measured on N claims"), never a bare percentage. The About page says nobody outside the team has used Topple yet; keep that true.
7. Submit before 5 pm EST Monday (aim for noon). Monday: no behaviour changes.

**Live-eval work (optional; plan in `docs/live-eval-plan.md`, owner's to run)**
- Fill in "Your label" for the 9 disputed claims in `eval/live/label-review.md`.
- Paid uncited baseline (~$0.25): `python -m topple_pipeline.live_eval --samples eval/live/uncited.json --json eval/live/uncited-baseline.json`.
- Repeatability run (~$0.90): server with `TOPPLE_EVAL_UNCACHED=1`, then `--edges eval/edges.jsonl --limit 30 --repeat 3`.
- Then improvements, one change per run: extractor keyword-query quality, two queries merged, 5-6 candidates graded by word overlap, a second search source, automatic full text when the abstract doesn't settle a claim. Gate: wrongly-supported must not rise and accuracy must rise on a held-out half. Do not loosen the "pick the weaker verdict" rule.

## 7. Planned features (after the hackathon)

From the ranked tables in `docs/user-stories*.md`:
- **Claude Skill:** not built (README lists it as pending).
- Batch of DOIs for systematic reviewers; alerts when a cited paper is later retracted (needs accounts and email).
- Fetch and grade web pages (the biggest coverage gap for students and policy analysts; needs SSRF safeguards).
- Topple Live: check text over 5,000 characters in several passes; "check this citation" for a selected reference; open a Live result as a full tower on the site; a check button on chat pages (invasive, high risk); Chrome Web Store listing. Firefox/Safari: no.
- Word/Google Docs route and paragraph-plus-references input for literature-review writers.
- Raise or remove the 200,000-character parse cap (large papers cannot be scanned for hidden text).
- First priority after the deadline: put it in front of two or three real reviewers or PhD students and let what they hit set the order.

## 8. Important context and conventions

- **Naming:** the project was planned as "Jenga", so some file names (`docs/superpowers/specs/*jenga*`) still say so.
- **Credits:** Michael Nguyen (github michvinh-7) built Topple. Topple Live and the pitch deck are by Kishan Rishik Kota.
- **Honesty is a feature.** The trust page and every doc state limits. Do not claim more than the measurements show. Evidence guarantee: no verdict other than "can't verify" without a verbatim quote from the source. Missing evidence never props a block up or knocks it down.
- **Do not change** the "choose the weaker verdict when torn" rule to chase accuracy; it is what keeps wrongly-supported low.
- **Overrides contract:** reason prefixes in `web/lib/passage.ts` ("From a passage you pasted: “", "From the open full text: “", "From the abstract, after you argued: “") must match `_RECHECKED` in `core/topple_core/report.py`.
- **Parity:** any scoring change must land in both `core/` and `core-ts/`; regenerate the schema with `python -m topple_core.schema > contract/graph.schema.json` (from `core/`).
- **Extension changes** need `npm run pack -w extension` to regenerate `web/public/live/topple-live.zip`.
- **Models and cost:** public grading and extraction use `claude-sonnet-5-5` ($2 / $10 per million tokens in/out). Real-model checks cost money; ask before running paid evals.
- **Secrets:** `.env` holds `ANTHROPIC_API_KEY` and is git-ignored. Never commit it or paste keys. Key settings: `EXTRACT_MODEL`, `GRADE_MODEL_PUBLIC`, `GRADE_MODEL_DEMO`, `DAILY_SPEND_CAP_USD`, `RUN_BUDGET_USD`, `ALLOWED_ORIGINS`, `DATABASE_URL`, `OPENALEX_API_KEY`, `ADMIN_TOKEN`, `TOPPLE_EVAL_UNCACHED`.
- **Local run:** `pip install -e core -e "pipeline[dev]"`, `npm ci`, `topple serve` (API on :8000), `npm run dev -w web`; set `NEXT_PUBLIC_API_URL=http://localhost:8000` in `web/.env.local`. Without it the site runs demo-only. `topple doctor` checks setup for free.
- **Git habits in this project:** feature branches off `master`, PRs with a Checks section, commit messages end with the Claude co-author trailer. Never commit PDFs of papers (the repo is public); `eval_big/` and `.claude/` are git-ignored.
- **Known quirks:** the repo's `.venv` is Python 3.15 and in one session could not import `topple_core` (run pytest with `PYTHONPATH=core:pipeline`); `next build` does not disturb a running `next dev`; ports 8001 and 8002 may be taken by other local apps; branded Chrome ignores `--load-extension` (use CDP `Extensions.loadUnpacked` when testing); BSD `sed` needs `-i ''`; `edge-N` ids in Live eval output are interleaved by label and are not row N of `eval/edges.jsonl`.

## 9. Where to look

| Question | File |
|---|---|
| How it works, status, evaluation | `README.md` |
| Pipeline stages, env vars, deploy | `pipeline/README.md` |
| Web app and Vercel settings | `web/README.md` |
| Extension install and behaviour | `extension/README.md` |
| Event stream and graph contract | `contract/events.md`, `contract/graph.schema.json` |
| The new pages | `web/app/check`, `web/app/about`, `web/components/StackDiagram.tsx`, `web/lib/steps.ts` |
| Grey-block passage check | `web/components/GreyPassage.tsx`, `web/lib/greyPassage.ts`, `web/test/greyPassage.test.tsx` |
| Original design | `docs/superpowers/specs/2026-11-27-jenga-design.md` |
| Feature specs | `docs/superpowers/specs/2026-12-05-*.md` |
| Who it is for | `docs/user-stories.md`, `docs/user-stories-live.md` |
| Live measuring and improvement plan | `docs/live-eval-plan.md`, `eval/live/README.md` |
| Eval how-to and results | `eval/README.md`, `eval/results*.md` |
