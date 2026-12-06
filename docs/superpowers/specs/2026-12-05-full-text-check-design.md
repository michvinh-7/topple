# Saying why a link can't be verified, and checking open full text on request (5 Dec 2026)

## Why

The panel told readers "No text we can read was available" for every link that couldn't be verified,
even where the abstract had been read. A reader who opened the DOI found the article and the sentence
easily. Zhang 2019 in the first example is one: its abstract says nothing about survival, and its
open introduction says "The 5-year survival rate for NSCLC is only 15%."

## Approaches

1. **Say what really happened (picked).** The panel names what was read, gives the recorded reason and
   links to the source. No verdict changes.
2. **"Check the full text", on request (picked).** For articles in Europe PMC's open-access set, the
   paragraphs closest to the claim are graded the same way as a pasted passage. The reader decides
   whether to apply the verdict. One model call per press; nothing is stored.
3. **Read full text in every run.** Costs more per paper and the published figures were measured on
   abstracts. Left for after the hackathon.

## Limits

- Only Europe PMC's open-access set. Other open copies are not fetched.
- At most 6000 characters of the article are read, chosen by shared words and figures, so a relevant
  sentence can be missed.
- A sentence found in an introduction may repeat another study. The result names the section and
  says so; Topple does not follow the citation.
- The saved example runs and the published accuracy figures are unchanged.
