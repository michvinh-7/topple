# Topple Live samples

Sample paragraphs for `POST /claims/check` (the browser extension's endpoint), written the way a chatbot answers: claims with no citation, author-year citations with no title or DOI, a made-up DOI, a mixed literature. Run them against a server:

```sh
topple serve                                  # in one terminal (needs ANTHROPIC_API_KEY)
python -m topple_pipeline.live_eval           # in another; prints time, cost and verdicts per claim
python -m topple_pipeline.live_eval --only fake-doi
python -m topple_pipeline.live_eval --api https://<deployed server>
```

Each check spends real Claude money (a few cents; the server caps one check at $0.50). Set `TOPPLE_KEY` (and `TOPPLE_PROVIDER`, default `anthropic`) to use your own key.

## Expectations

A sample can say what verdict a claim should get, by a piece of its text:

```json
"expect": { "Mindfulness meditation reduces": "unsupported" }
```

Verdicts: `supported`, `shaky`, `unsupported`, `unverified`. The report marks each as met or missed and counts them at the end. Only `fake-doi` has one so far, because it is the only case with a certain answer (a DOI no registry knows must sink the claim). Add the others after reading real results and checking the quoted abstracts yourself, never from memory.

## Measuring it

The last lines of every run are a scorecard: verdict accuracy, a confusion matrix, how often a claim was wrongly called supported (the dangerous error) or wrongly unsupported, time p50/p95, cost per check, and a structural check that every span, verdict and score is valid.

```sh
# 30 human-labelled claims from eval/edges.jsonl (supported / partly / contradicted), labels mixed
python -m topple_pipeline.live_eval --edges eval/edges.jsonl --limit 30 --json eval/live/baseline.json

# repeatability: the same text three times; reports which samples changed verdict.
# Start the server with TOPPLE_EVAL_UNCACHED=1, or repeats just replay the cached grade.
TOPPLE_EVAL_UNCACHED=1 topple serve
python -m topple_pipeline.live_eval --repeat 3
```

The results file keeps each claim's full graph, so the grader's quote and reason for every source are under `graph.edges[].evidence`. Read those before deciding a miss is the model's fault: some labels are arguable.

A `partly` label should come back `shaky`, a `contradicted` one `unsupported`. About 30 checks cost a few dollars; add `--repeat` and it multiplies. The free checks (structure, hostile text, capped claim counts) run in the normal pipeline tests (`tests/test_live_metrics.py`, `tests/test_live_robustness.py`).

## Demo result for the extension

`--save-sample extension/static/sample.json --only ai-tutoring` saves a real result as the extension's "Try a sample", replacing the illustrative one. Rebuild the extension afterwards.
