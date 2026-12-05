# Claim coverage, borrowed data, and a "read together" marker

## Why
On the demo paper, extraction kept 7 of about 39 sentences with citations, and linked the retracted
dataset to one of the three conclusions computed from it.

## Goals
- Every sentence with a numbered citation reaches the tower as a claim.
- A conclusion computed from borrowed data rests on the sentence that borrows it.
- A shaky claim with several sources, each judged alone, says so.

## Not goals
- No change to grading, scoring or verdicts. Published accuracy figures keep describing the grader.
- No hand edits to the demo, and no choosing which blocks are marked.

## Approaches
- A stronger prompt only: cheapest, but the prompt already asks for both things.
- **Picked:** code finds the cited sentences and asks Claude for the missing ones; a second, narrow
  question traces borrowed data into conclusions. Both only add; neither can fail a run.
- Joint grading of a sentence's sources, or full-text grading: needs new accuracy testing. Deferred.

## Limits
Sentence finding needs a numbered reference list and bracketed numbers. Author-year and superscript
styles are unchanged.

## Marker (separate branch)
Rule: a claim that is wobbling, cites two or more sources, has at least one graded "partly", and has no
source that contradicts it, is retracted or is corrected. Neutral marker, never green:
"Each source covers only part of this sentence. Read them together."

## Pass conditions for the one demo run, fixed in advance
All 60 references; most cited sentences present as claims; all three conclusions resting on the
borrowed Poore data. The result is reported either way.
