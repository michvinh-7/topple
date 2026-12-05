# Re-check one link against a pasted passage

## Why
Grading reads only abstracts, so some "partly" and "can't verify" links stay uncertain even though the
paper behind the source settles them. A reader who has that paper can paste the sentences and ask again.

## Approaches
- **Paste a passage, re-grade that one link (picked).** Helps the yellow blocks, which usually have an abstract already.
- Add a DOI. Mostly fetches another abstract; only helps sources that weren't found. Not built.
- Fetch full text automatically. Larger, and free full text is not always there. Not built.

## Behaviour
- `POST /claims/passage` with `{"claim", "passage"}` (passage up to 6,000 characters) grades with the same prompt
  and verbatim-quote check as abstracts. Nothing is cached or stored.
- Spend: the visitor's own key, or the site's key under the daily cap and a per-IP hourly limit.
- The web app offers it on a claim's links that are not "supported" and whose source is not retracted or missing.
- Nothing changes until the reader presses "Use this verdict". "Can't verify" can never be applied, so an
  unrelated passage cannot remove a doubtful link from the score.
- Applying adds a `set_verdict` override by Claude whose reason carries the quote. The card shows that quote,
  labelled as coming from the reader's text, which Topple cannot confirm belongs to the source. Undo works.
- The demo is only changed in the reader's own page; reloading restores it.

## Not doing
No DOI input, no combining passage with abstract, no change to scoring, the graph schema or the demo file.
