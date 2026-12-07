# Topple eval results

- Date: 2026-12-07 02:48 UTC
- Model (edge grading): claude-opus-5-5
- Inputs: 0 edges, 880 citations, 0 planted PDFs, 0 clean PDFs
- Spend (USD): $0.0000 (metered this run; cached items cost nothing)
- Tool version: topple_pipeline 0.1.0 (eval format 1)
- Edge labels were judged against the cited abstract only, which is all the pipeline sees.
- Items are scored as a user would see them, outage-dependent ones included; only unexpected crashes are 'errors', and a headline figure shows a 'strict' value (errors and outage-dependent items as misses) beside it when there are any.

Skipped inputs:
- edges: eval/none.jsonl not found, skipped
- hidden/planted: eval/none/planted not found, skipped
- hidden/clean: eval/none/clean not found, skipped


## Citations (resolve + retraction notices)

880 items: 880 evaluated, 0 errored

- Retraction recall: 400/400 = 100.0%
- Clean-flagged-retracted rate: 2/399 = 0.5% (labelled ok but predicted retracted)
- Clean flagged corrected/concern: 0/399 = 0.0% (labelled ok but predicted corrected or concern)
- Fabrication catch rate: 81/81 = 100.0% (labelled fabricated and resolve says not_found)
- False not_found rate on real references: 0/799 = 0.0% (labelled ok or retracted but resolve says not_found)
- Unresolved rate (labelled retracted): 0/400 = 0.0%
- Unresolved rate (labelled ok): 0/399 = 0.0%
- Unresolved rate (labelled fabricated): 0/81 = 0.0%
- Notice check unavailable: 0 (scored as shown to users, i.e. ok; these are not cached, so rerun to retry)

### Failures

- `10.2147/ijn.s129274` label ok, resolve found, predicted retracted (clean paper flagged retracted): Ke S. Gold nanoparticles enhance TRAIL sensitivity through Drp1-mediated apoptotic and autophagic mitochondrial fission 
- `10.3727/096504017x15024946480113` label ok, resolve found, predicted retracted (clean paper flagged retracted): Jia D. lncRNA C2dat1 Promotes Cell Proliferation, Migration, and Invasion by Targeting miR-34a-5p in Osteosarcoma Cells.

### Outage-dependent items

Items whose result depended on a registry or Claude outage, listed whether or not they matched their label. The strict figures treat them as the worst case (lower success rates, higher failure rates); rerun until none remain (unavailable results are not cached), or report them.

Count: 0

- none
