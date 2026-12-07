# Topple

[![CI](https://github.com/michvinh-7/topple/actions/workflows/core.yml/badge.svg)](https://github.com/michvinh-7/topple/actions/workflows/core.yml)

**Pull a bad source. Watch what falls.**

**[Try it live](https://topple-live.vercel.app)** · [Topple Live, the Chrome extension](https://topple-live.vercel.app/live) · [What you can and can't trust](https://topple-live.vercel.app/evidence)

![The example tower after a retraction: two retracted sources take down three claims and all three conclusions.](docs/images/tower-after-retraction.png)

## The problem

A paper's conclusions, or a chatbot's answer, can rest on a source that was retracted, does not exist, or does not say what it is cited for. Checking that by hand means opening every reference. Topple is for students, researchers and anyone who needs to know whether a cited claim holds up before relying on it.

- **Check a paper:** Topple turns it into a tower, with cited sources at the bottom, the claims that cite them in the middle and the paper's conclusions on top. It checks every source (does it exist, has it been retracted or corrected, does it say what the claim says it does) and passes the damage upward. Pull out a weak source and you see which conclusions wobble or fall.
- **Check what you are reading:** [Topple Live](#topple-live) does the same for text you select on any page, such as a ChatGPT answer or your own draft.

Scores test the **sources**, not a paper's own experiments. Sources are looked up in research databases, so web pages cited as sources are not checked automatically; you can paste a passage from one to check a claim against that text.

## Try it in a minute

1. Open [topple-live.vercel.app](https://topple-live.vercel.app). No account or key is needed.
2. Press **Apply the retraction** and watch a real paper's conclusions fall.
3. Click any block to read the evidence behind it.
4. Press **Check a paper** to run your own: a PDF, pasted text, a DOI or a reference list.

The server sleeps when unused, so the first live check can take up to half a minute longer.

Built for SlayHacks 2026.

---

## How it works

```
 PDF / text / DOI
        │
   parse ──► hidden-text scan        PyMuPDF; flags white, tiny, off-page and instruction-like text
        │
   extract                           Claude reads the paper: references, cited claims, own-data claims, conclusions
        │
   resolve                           OpenAlex → Crossref → PubMed: does each reference exist?
        │
   check                             Crossref / Retraction Watch: retracted, corrected, expression of concern?
        │
   grade                             Claude grades each claim–source link; every verdict needs a verbatim quote
        │
   score                             weakest-link stability, identical in Python and the browser
        │
   tower ◄── live event stream       blocks appear as each check finishes
```

**The stability rule, in one sentence:** a claim is only as strong as the weakest source it depends on; background sources can only dent it.

- Source health comes from databases, never the model: ok 1.0 · corrected 0.7 · expression of concern 0.5 · retracted 0.0 · not found 0.0.
- "Not found" needs positive evidence (a dead DOI, or a journal article that matches nothing). Everything else that fails to resolve is *unresolved* and shown hatched grey, never counted as a failure.
- "Can't verify" links (no abstract, or an abstract that doesn't settle the claim) are left out of the score, so missing evidence never props a block up or knocks it down. A claim left unscored is purple when a source was found, and hatched grey when none was.
- A whole-paper check grades from abstracts. On a link that can't be verified you can ask again: Topple reads the closest paragraphs of the article if it is in Europe PMC's open-access set, or checks a passage you paste. Either way a verdict needs a word-for-word quote, and nothing changes unless you apply it.
- Paper text is treated as data, never instructions, and hidden text is flagged on the paper's foundation slab.

## How AI is used, and where it is not

| Claude does | Fixed code and databases do |
|---|---|
| Read a paper and pick out its references, claims and conclusions | Say whether a source exists or has been retracted (OpenAlex, Crossref, PubMed, Retraction Watch data) |
| Grade whether an abstract or passage supports a claim, with a quote | Reject a verdict whose quote is not in the source word for word |
| Pick out claims in selected text and write the search query (Topple Live) | Compute every score, with the same weakest-link rule in Python and TypeScript |
| Reply when you argue a verdict, and propose changes you ask for | Apply a change only after you accept it |

The site and extension use `claude-sonnet-5-5` by default. You can use your own Anthropic or Gemini key; the Gemini path is lightly tested: its automated tests use a mocked API, one full paper check has run live on `gemini-3.8-flash`, and its accuracy hasn't been measured.

**Responsible use**
- Claude never sets a score; only you can pin one, with a reason.
- Paper and page text is treated as data, never instructions, and hidden text in a PDF is flagged.
- What can't be checked is shown as unchecked, not as passed or failed.
- Uploaded PDFs and pasted text are not listed in the public library. Text you check is sent to the Topple server and to the model provider.
- A daily spend cap and per-visitor limits protect the public server.
- The error rates, including the ones that are not flattering, are under [Evaluation](#evaluation).

## More you can do

**Reference list only:** paste a bibliography or BibTeX instead of a paper to check that each source exists and hasn't been retracted, without reading any claims.

**Argue this:** on any source with a DOI, the Argue this button lets you say what you think the abstract says. Topple reads it again with your reasoning and replies. The verdict moves only if a sentence of the source backs it, so insisting alone changes nothing. It costs one model call and shares the hourly re-check limit.

**Export:** the Export button under any tower saves a report as Markdown or, through the browser's print dialog, as a PDF. It lists every conclusion, claim and source with its verdict and quote, the changes you made, and the limits.

You can step in when the machine is wrong: change a verdict, flip a source between central and context, pin a score with a reason, reclassify a claim, or type an instruction and let **Ask Claude to adjust** propose a change you preview before accepting. Every change is logged in the report.

## Topple Live

A Chrome extension, built by Kishan Rishik Kota. Select text on any page, right-click and choose **Check claims with Topple**, or paste it into the side panel.

- Each claim is marked supported, shaky, unsupported or couldn't verify, with the deciding quote and a small tower you can pull apart.
- No citation in the text? Topple searches OpenAlex for related papers and says that it found them itself.
- A figure that none of the backing abstracts contain is flagged.
- Claims are highlighted on the page, and the last 20 checks are kept in your browser.

**Install:** download [`topple-live.zip`](https://topple-live.vercel.app/live/topple-live.zip), unzip it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the folder. Details in [`extension/README.md`](extension/README.md).

**Measured** on 30 claims that each cite a DOI (5 Dec 2026): 21 of 30 verdicts matched the label, 1 of 17 claims not fully backed by their source was called supported, and none of 13 backed claims was called unsupported. The set is small and may overlap examples the grader was tuned on. **Claims with no citation have not been scored.** Up to 6 claims and 5,000 characters per check.

<img src="web/public/live/pull-a-source.png" alt="A claim in the side panel with one source pulled out; the claim drops to unsupported." width="380">

The picture shows the extension's built-in sample, whose papers and quotes are invented to show the layout.

## Status (7 Dec 2026)

| Part | State |
|---|---|
| **Core engine** (`core/`, `core-ts/`) | ✅ Done. Graph contract, weakest-link scoring, overrides, Markdown report. Python and TypeScript parity-tested on shared fixture towers. |
| **Web app** (`web/`) | ✅ Done. Tower, evidence cards, pull/restore, overrides, Ask Claude to adjust, upload, live progress, full-text and pasted-passage checks, arguing a verdict, phone layout, bring-your-own-key settings, history, searchable library and evidence page. |
| **Pipeline service** (`pipeline/`) | ✅ Done. Parse, hidden-text scan, extraction, lookups (OpenAlex, Crossref, PubMed, Europe PMC), retraction checks, grading, runner, API, DOI input, spend cap, rate limits, `topple` CLI. |
| **Topple Live** (`extension/`) | ✅ Chrome extension for checking claims in text you select. Installed as an unpacked download; not on the Chrome Web Store. |
| **Example papers** | ✅ The home page shows two real Topple runs (checked 5 Dec): in [one](https://doi.org/10.1186/s12967-023-04582-w) a retraction topples every conclusion; in [the other](https://doi.org/10.1371/journal.pone.0261980) a paper cites a retracted study only as background, so its conclusion holds. |
| **Eval numbers** | ✅ Retraction and fabrication checks, and claim grading. See [Evaluation](#evaluation). Hidden-text detection is measured on 40 generated PDFs (17 of 19 planted flagged, 3 of 21 clean flagged) and checked against 65 real arXiv papers (1 false alarm). See `eval/README.md`. |
| **Deployment** | ✅ Web on Vercel, API on Render. |

Tests passing on 7 Dec: core 100 · pipeline 1198 (3 skipped) · core-ts 45 · web 575 · extension 110.

## Evaluation

### Retraction and fabrication checks

1,315 references in two sets: 435 run on 5 Dec 2026 ([report](eval/results.md)) and 880 new ones run on 6 Dec ([report](eval/results-citations-fresh.md)). These checks look records up in registries and use no model.

| Check | Result |
|---|---|
| Retracted papers caught | 597/597 |
| Clean control papers wrongly flagged as retracted | 0/625 (see below) |
| Fabricated references caught (reported not found) | 91/91 |
| Real references wrongly reported not found | 0/1,224 |

**Limits:**
- The retracted labels come from Crossref's retraction records, which Topple also reads. This shows the check works end to end against those records, not that it finds retractions nobody recorded.
- 627 papers were labelled clean and 2 were flagged as retracted ([10.2147/ijn.s129274](https://doi.org/10.2147/ijn.s129274), [10.3727/096504017x15024946480113](https://doi.org/10.3727/096504017x15024946480113)). Both have publisher retraction notices that Crossref did not link; Topple caught them through OpenAlex. The labels were wrong, so both are left out of the clean count. The second report shows the raw 2/399.
- The same gap means other clean-labelled papers could be retracted without either source knowing.
- The fabricated references are ours: 10 from a fixed list and 81 written by Claude, each kept only if the registries did not know it. This checks consistency; it is not a rate for any AI-invented citation.
- About 24 of the 1,315 rows were checked by hand, plus the 2 flagged ones.
- At 95% confidence: at least 99% of retractions caught, at most 0.7% of clean papers falsely flagged, and at most 0.4% of real references wrongly reported not found.

### Claim grading

Topple is built to be cautious: a citation passes only when its source clearly supports the claim. Claim grading with `claude-sonnet-5-5`, run on 5 and 6 Dec 2026:

| | [SciFact](https://github.com/allenai/scifact) dev set, 339 pairs ([report](eval/results-scifact.md)) | SciFact train set, 919 pairs ([report](eval/results-scifact-train.md)) | Our labelled set, 43 pairs ([report](eval/results-edges.md)) |
|---|---|---|---|
| Correctly separates "supported" from "needs review" | 84.4% (286/339) | 81.4% (748/919) | 83.7% (36/43) |
| Same measure if everything were flagged | 59.3% (201/339) | 59.7% (549/919) | 60.5% (26/43) |
| Not-supported claims wrongly passed | 1.0% (2/201) | 1.6% (9/549) | 3.8% (1/26) |
| "Supported" verdicts that matched the label | 97.8% (87/89) | 95.9% (208/217) | 91.7% (11/12) |
| Supported claims flagged for review anyway | 37.0% (51/138) | 43.8% (162/370) | 35.3% (6/17) |
| Exact verdict match | 72.6% (246/339) | 69.4% (638/919) | 62.8% (27/43) |

**The trade-off:** roughly 35% to 44% of supported claims are also flagged for review.

**Limits:**
- All three sets are judged on abstracts only.
- The SciFact dev and train sets are parts of one dataset, not two independent tests.
- The SciFact runs test the grading step alone, without reference lookup. The dataset is public and from 2020, so the model may have seen it in training. It has no "partly supported" label, so that verdict always counts against the exact match.
- Our set is small. We used its failures to find and fix bugs in how sources were looked up and read, and added the "needs review" measure after seeing its results.

How to reproduce these: [`eval/README.md`](eval/README.md).

## Quick start

You need Python 3.12+ and Node 22.

```sh
git clone https://github.com/michvinh-7/topple.git
cd topple

# Python: engine + pipeline
python3 -m venv .venv && source .venv/bin/activate
pip install -e core -e "pipeline[dev]"

# Node: browser engine + web app
npm ci
```

Run the demo (no API key, no backend):

```sh
npm run dev -w web          # http://localhost:3000
```

Run the full app, checking real papers. Set it up once with two env files (both git-ignored):

```sh
cp .env.example .env                  # then put your ANTHROPIC_API_KEY in it
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > web/.env.local
```

Then, each time:

```sh
topple serve                # the API (reads .env when run from the repo root)
npm run dev -w web          # the web app, in a second terminal
```

`topple doctor` checks your setup for free. Variables already set in your shell win over `.env`.

Other commands: `topple precompute` (run one paper as the demo, costs Claude credits) and `topple eval` (measure accuracy on labelled examples). Each has `--help`.

## Tests

```sh
(cd core && pytest -q)
(cd pipeline && pytest -q)
npm test -w core-ts
npm test -w web
npm run typecheck -w web
```

CI runs all of these on every push, and fails if the Python and TypeScript engines disagree or `contract/graph.schema.json` is stale. After changing the schema, regenerate it with `python -m topple_core.schema > contract/graph.schema.json` (from `core/`).

## Repo layout

| Path | What it is |
|---|---|
| `core/` | `topple_core` (Python): graph schema and validation, stability scoring, overrides, Markdown report. |
| `core-ts/` | `@topple/core`: the same engine in TypeScript, used by the browser so pulls recompute instantly. |
| `contract/` | `graph.schema.json` (generated from `core/`) and `events.md` (the pipeline's event stream). The web app and pipeline are both built against these. |
| `fixtures/towers/` | Hand-checked test towers both engines must agree on, plus `reject/` graphs both must refuse. |
| `pipeline/` | `topple_pipeline`: FastAPI service, one module per stage, the `topple` CLI, Dockerfile. See [`pipeline/README.md`](pipeline/README.md). |
| `web/` | Next.js app. See [`web/README.md`](web/README.md). |
| `extension/` | Topple Live, the Chrome extension. See [`extension/README.md`](extension/README.md). |
| `eval/` | Format and instructions for the labelled eval set. See [`eval/README.md`](eval/README.md). |
| `render.yaml` | Render blueprint for the pipeline service. |
| `docs/superpowers/` | Design spec and implementation plans. |

## Deploy

- **API:** Render, from `render.yaml`, with Supabase Postgres. Environment variables and steps in [`pipeline/README.md`](pipeline/README.md).
- **Web:** Vercel with root directory `web`. Settings in [`web/README.md`](web/README.md). Without `NEXT_PUBLIC_API_URL` the site runs in demo-only mode.

Public limits: PDFs up to 20 MB and 60 references, 3 new papers per visitor per hour, and a daily cap on Claude spend.

## Design docs

The project was planned under its working name, Jenga, so the file names still say so.

- Spec: [`docs/superpowers/specs/2026-11-27-jenga-design.md`](docs/superpowers/specs/2026-11-27-jenga-design.md)
- Plans: [core](docs/superpowers/plans/2026-11-27-jenga-core.md) · [tower](docs/superpowers/plans/2026-11-27-jenga-tower.md) · [pipeline](docs/superpowers/plans/2026-11-28-jenga-pipeline.md) · [UI redesign](docs/superpowers/plans/2026-11-29-jenga-ui-redesign.md)

## Built with

Python, FastAPI, PyMuPDF, pydantic · TypeScript, Next.js, React, Tailwind · OpenAlex, Crossref, PubMed, Europe PMC, Retraction Watch data · Claude (extraction, grading and adjustments), with development done alongside Claude Code.

By [Michael Nguyen](https://github.com/michvinh-7). Topple Live (the Chrome extension) and the pitch deck are by Kishan Rishik Kota.
