# Topple eval results

- Date: 2026-12-05 20:08 UTC
- Model (edge grading): claude-sonnet-5-5
- Inputs: 43 edges, 0 citations, 0 planted PDFs, 0 clean PDFs
- Spend (USD): $0.0053 (metered this run; cached items cost nothing)
- Tool version: topple_pipeline 0.1.0 (eval format 1)
- Edge labels were judged against the cited abstract only, which is all the pipeline sees.
- Items are scored as a user would see them, outage-dependent ones included; only unexpected crashes are 'errors', and a headline figure shows a 'strict' value (errors and outage-dependent items as misses) beside it when there are any.

Skipped inputs:
- citations: eval/none.jsonl not found, skipped
- hidden/planted: eval/hidden/planted not found, skipped
- hidden/clean: eval/hidden/clean not found, skipped

## Edges (claim to cited abstract)

43 items: 43 evaluated, 0 errored

- Edge accuracy: 27/43 = 62.8%
- False-Supported rate: 1/26 = 3.8% (labelled not supported but graded supported / all labelled not supported)
- Of the scored edges, grading unavailable: 0; DOI not resolvable: 0; abstract lookup unavailable: 0 (scored as cant_verify, which is what a user would see; grading and lookup failures are not cached, so a rerun retries them)

### Supported or needs review

The same verdicts read two ways: "supported" passes a citation; every other verdict flags it for a look.

- Two-way accuracy: 36/43 = 83.7%
- Not fully supported, and flagged: 25/26 = 96.2%
- Graded supported, and labelled supported: 11/12 = 91.7%
- Labelled supported, but flagged anyway: 6/17 = 35.3%
- Baseline, flagging everything: 26/43 = 60.5% (two-way accuracy with no grading at all)

### Confusion matrix (rows = label, columns = predicted)

| label \ predicted | supported | partly | contradicted | cant_verify |
|---|---|---|---|---|
| supported | 11 | 5 | 0 | 1 |
| partly | 1 | 13 | 0 | 7 |
| contradicted | 0 | 1 | 3 | 1 |
| cant_verify | 0 | 0 | 0 | 0 |

### Failures

- `10.3322/caac.70090` label contradicted, predicted partly: Lung cancer ranks first in mortality and second in morbidity among malignant tumors worldwide.
- `10.1016/j.tmaid.2020.101738` label partly, predicted cant_verify: Selection bias with young healthy patients rendered several studies irrelevant for severely ill patients.
- `10.1016/j.ccell.2022.02.002` label supported, predicted partly: B cells and plasma cells in NSCLC are associated with better outcomes.
- `10.3389/fimmu.2020.01409` label partly, predicted supported: Anti-malarial agents have immunomodulatory effects that may have clinical benefit.
- `10.1038/s41467-019-09762-1` label partly, predicted cant_verify: The 5 year overall survival rate for NSCLC patients remains at a low level (approximately 15%).
- `10.1002/14651858.cd013587.pub2` label contradicted, predicted cant_verify: Other trials with same drug and population found fewer infections in HCQ groups without statistical significance.
- `10.1158/2159-8290.cd-17-1134` label supported, predicted partly: The host microbiome contributes to maintaining host-immune balance and shaping tumor microenvironment, thus to cancer pr
- `10.1007/s40199-020-00353-w` label supported, predicted partly: Vahedi et al. observed no beneficial change with HCQ as part of a broad regimen.
- `10.3389/fcimb.2023.1165790` label supported, predicted partly: Intratumor microbiome may promote cancer via pro-carcinogenic inflammation, immunosuppressive microenvironment or T cell
- `10.1056/nejmoa2012410` label partly, predicted cant_verify: Four of nine comparative observational studies showed no significant mortality difference between HCQ and controls.
- `10.4414/smw.2020.20262` label supported, predicted cant_verify: Intson et al. re-analysis found no differences in viral clearance between groups on days 3-6.
- `10.1001/jamacardio.2020.1834` label supported, predicted partly: Many studies reported prolonged QT intervals in HCQ-treated patients.
- `10.1007/s00134-020-06142-y` label partly, predicted cant_verify: Many studies reported prolonged QT intervals in HCQ-treated patients.
- `10.15585/mmwr.mm6915e6` label partly, predicted cant_verify: Symptom types and frequency are similar to previous studies of U.S. health care providers.
- `10.1038/s41598-019-44012-w` label partly, predicted cant_verify: Combining a five-gene blood microbiome signature with serum alpha-fetoprotein testing yields superior sensitivity for ea
- `10.1016/j.cell.2014.03.011` label partly, predicted cant_verify: Restoring helminth colonization in industrialized populations reverses antibiotic-induced gut dysbiosis and restores reg

### Outage-dependent items

Items whose result depended on a registry or Claude outage, listed whether or not they matched their label. The strict figures treat them as the worst case (lower success rates, higher failure rates); rerun until none remain (unavailable results are not cached), or report them.

Count: 0

- none
