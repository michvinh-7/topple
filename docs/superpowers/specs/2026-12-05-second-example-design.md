# A second example paper (5 Dec 2026)

## Why

The current example shows conclusions already fallen. A visitor never sees a green conclusion fall
when they pull something. The second example should show that, and should show that citing a
retracted study does not by itself knock a paper down.

## The paper

Rojas-Serrano J. et al. (2022). Hydroxychloroquine for prophylaxis of COVID-19 in health workers:
A randomized clinical trial. PLOS ONE 17(2): e0261980. https://doi.org/10.1371/journal.pone.0261980

Open access under the Creative Commons Attribution License (stated in the PDF). Its numbered list
has 33 references, counted from the PDF without Claude. Reference 19 is Mehra et al., marked
RETRACTED in the list, and the text calls the article "later retracted".

## Approaches

- **A. Use the saved public run from 3 December.** Free, but made before the 5 December fixes: 10
  claims for 33 sources and several sources unresolved.
- **B. Run the paper once with the current pipeline (picked).** One paid run, and the result may
  differ from the saved one.
- **C. Search for a paper where pulling one source turns a green conclusion red.** Several paid runs
  with no guarantee, too close to the deadline.

## Pass conditions, written before the run

1. The whole reference list is read: all 33 references are in the graph.
2. The headline conclusion (hydroxychloroquine's effect against placebo) is green, and pulling a
   claim under it makes it fall.
3. The retraction is found: Mehra et al. is marked retracted.
4. The green and red blocks hold up when checked against their quotes.

A source pull that only turns the conclusion yellow is reported as that. No verdict is edited by
hand. One run is judged; it is repeated only if it stops with an error or leaves links ungraded.
If it fails, the second example is dropped, or the user decides whether A is good enough.

## If it passes

The home page gets a tab for each example, each with its own one-sentence finding above the tower,
beside "Your paper". It is merged only if finished and checked by Sunday evening, 6 December.

## Result of the run (5 Dec 2026, Claude Sonnet 5.5)

1. Pass: all 33 references are in the graph.
2. Pass: the conclusion is green (1.0), and pulling the claim with the trial's own infection result
   makes it fall. No source pull changes the conclusion, because it rests on the trial's own data.
3. Pass: Mehra et al. is marked retracted.
4. Mostly: the green blocks checked hold up. Both fallen claims cite Mehra only as background; one of
   them says itself that the article was later retracted. That follows the scoring rule and was left.

Also seen: 19 of 35 claims could not be scored, and reference 11 (corrected) is linked to no claim.

The run flagged hidden text: lines reading `a1111111111` in white, left by the PLOS ONE page
template. The scanner now excuses that exact string when its only fault is being white. The scan
alone was rerun on the PDF and its field replaced in `web/public/papers/hcq.json`; nothing else in
the saved run was changed.

## Follow-ups the same evening

- The 19 grey claims: 10 had an abstract that did not settle them, 3 had sources with no abstract, 6
  had no source found. Claims with a source that was read are now shown purple, "Couldn't verify";
  grey hatching is kept for "Not found". Scores are unchanged.
- Reference 7 was refused because its registry title adds a French translation. A long title that is
  printed whole is now matched when all the registry adds is its translation. The saved run was not
  edited, so it still shows reference 7 as unfound; only a new paid run would change that.
- Full-text reading is left for after the hackathon: grading and the published figures use abstracts.
