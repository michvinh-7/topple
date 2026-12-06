# Topple Live: plan to measure and improve it

Deadline: Mon 7 Dec 2026, 5:00 pm EST. Plan written Sat 5 Dec; the schedule below starts Sunday.

The aim is to get Topple Live as close as it can get to what an abstract can settle, without raising how often it calls a claim "supported" when it shouldn't. Topple Live reads abstracts, so some claims can never be settled. "Maximum" means that ceiling, not 100%.

## Where we are

Baseline on 30 human-labelled claims that each cite a DOI (cost $0.286, `eval/live/baseline.json`, not committed):

| Number | Result |
|---|---|
| Verdict accuracy | 21/30 (70%) |
| Wrongly "supported" (the dangerous error) | 1/17 (6%) |
| Wrongly "unsupported" | 0/13 |
| Time | p50 6.2 s, p95 9.7 s |
| Cost per check | about $0.010 |

What the 9 misses were, from reading the grader's own reasons:
- 4 supported claims came back shaky. The grader prompt says to choose the weaker verdict when torn. That is by design.
- 3 came back "unverified" (edge-6, 8, 21). A human read the full paper; Topple read only the abstract.
- 1 dangerous: edge-14 ("anti-malarials have immunomodulatory effects that may have clinical benefit") came back supported. The grader's reading is defensible; the label is arguable.
- edge-3 was labelled "contradicted" and came back shaky. The grader found a real mismatch (incidence vs morbidity), so "partly" is reasonable.

Free retrieval check on the 24 uncited claims (`eval/live/uncited.json`): searching on the full claim sentence finds the source paper for 11/24. A short keyword query found all 13 misses. I wrote those queries myself knowing the answer, so that is an optimistic ceiling. The real figure needs a paid run that reads the extractor's own queries.

Caveats that apply to every number: n is small (1 error in 17 could mean anywhere from under 1% to about 30%); the edges set may overlap data the grader was tuned on; all 30 baseline claims cite a DOI, so the uncited path (the main use) has not been scored.

## Phase 0: make the measurement trustworthy (morning, about 2 hours)

1. **Review the 9 labels.** Open `eval/live/label-review.md`. For each, decide whether the label matches what the abstract supports and write your call under "Your label". Tell me the results and I will correct `eval/edges.jsonl` or note which stay disputed.
2. **Run the paid uncited baseline** (about $0.25):
   ```sh
   python -m topple_pipeline.live_eval --samples eval/live/uncited.json --json eval/live/uncited-baseline.json
   ```
   Send me the output. It gives two things at once: whether the extractor's query finds the right paper (the `searched "..."` line under each claim), and verdict accuracy on uncited claims.
3. **Split the data.** I will mark half of each set as "tune on" and half as "report on", so improvements are judged on claims we did not tune against.
4. **Repeatability** (about $0.90 for the 30 edge claims, three times). Start the server with `TOPPLE_EVAL_UNCACHED=1 topple serve`, then:
   ```sh
   python -m topple_pipeline.live_eval --edges eval/edges.jsonl --limit 30 --repeat 3
   ```
   Without that switch, repeats replay the cached grade and always look stable.

## Also: hidden-text check (free, done Sunday)

Not part of Live (pasted text has no PDFs), but it is a headline claim of the paper tower and had no number.
`python -m topple_pipeline.hidden_corpus` builds 40 PDFs; `python -m topple_pipeline.eval` scores them. First
run: 12 of 16 planted flagged, 1 of 9 clean flagged. After fixing the misses and the false alarms found on real papers: 17 of 19 planted
(15 of the original 16), 3 of 21 clean (0 of the original 9). Real arXiv papers: the first scanner raised 5 false alarms on
43; the fixed one raised 1 on 65, and 0 on 22 papers it had not seen when tuned. Publish counts, and list the gaps (paraphrased
instructions, a sentence at 3.5 to 4 pt, broad phrases flagging prose, papers over 200,000 characters cannot be scanned).

## Phase 1: finding the right paper (uncited claims)

Free to measure with `python -m topple_pipeline.live_retrieval`, which asks OpenAlex only.

Levers, in order of expected gain:
- Improve how the extractor writes its keyword search query (the biggest lever from the retrieval check).
- Have it write two queries and merge the results.
- Fetch 5 or 6 candidates instead of 3, then grade only the closest few by word overlap with the claim.
- Add Europe PMC or Semantic Scholar as a second source when OpenAlex returns weak results.

Keep a change if more claims land their source in the top 3 and cost stays under about $0.03 a check.

## Phase 2: grading

- Fix any blind spot the Phase 0 label review turns up, one prompt change at a time.
- Use full text automatically when the abstract does not settle a claim. The "Check the full text" code already exists in the paper tower. This would turn some "unverified" results into real answers, at one extra call for those claims only.
- Do not loosen the "pick the weaker verdict" rule to chase accuracy. That rule is what keeps wrongly-supported low.

**Gate for every change:** it ships only if wrongly-supported does not rise and accuracy rises on the report-on half. Change one thing per run so a result can be traced to its cause.

## Phase 3: extraction and speed (only if time allows)

- Check that claim spans are right and that the 6-claim cap keeps the most checkable claims.
- Try a cheaper model for extraction only; take it only if accuracy holds.

## Schedule

- **Sun morning:** Phase 0 (label review, paid uncited baseline, repeatability run).
- **Sun afternoon:** Phases 1 and 2, one change per run.
- **Sun night:** freeze. Re-run the final numbers once, update the trust page with them and the caveats above.
- **Mon:** no behaviour changes. Deploy, record the demo, submit before 5 pm EST (aim to submit well before).

## Budget

About $3 to $5 across all paid runs. Phase 1 retrieval work is free.

## Risks

- A grader change late on Sunday can break the verified demo flow. Every change needs the full pipeline suite and a before/after run; drop anything not clearly better.
- The uncited set tests paraphrase handling, which is easier than real chatbot text. Keep a few real chatbot-style paragraphs in the mix.
- Publish counts ("measured on N claims"), not a bare percentage.

## Reference

| Thing | Where |
|---|---|
| Runner, scorecard, `--edges`, `--repeat` | `pipeline/topple_pipeline/live_eval.py` |
| Scoring functions | `pipeline/topple_pipeline/live_metrics.py` |
| Free retrieval check | `pipeline/topple_pipeline/live_retrieval.py` |
| Uncited set (24 claims, verified basis quotes) | `eval/live/uncited.json` |
| Label review sheet | `eval/live/label-review.md` |
| Commands and notes | `eval/live/README.md` |
| PR with all of the above | #77 (`feat/live-eval`) |
