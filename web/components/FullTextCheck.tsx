"use client";

import { useState } from "react";
import type { Edge, Override } from "@topple/core";
import { checkFullText, fullTextOverride, type FullTextResult } from "../lib/passage";
import { VERDICT_WORDS } from "../lib/verdictWords";
import { Button } from "./ui/button";

export interface FullTextCheckProps {
  apiUrl: string;
  claim: string;
  doi: string;
  edge: Edge;
  onApply(ops: Override[]): void;
}

/** What is happening while the one request is out. The server doesn't report steps, so none are faked. */
function Fetching() {
  return (
    <div role="status" className="mt-2 flex items-start gap-3 rounded-lg border border-solid border-line bg-stage p-3 text-sm">
      <span data-spinner aria-hidden="true" className="mt-0.5 box-border size-4 shrink-0 animate-spin rounded-full border-2 border-solid border-line border-t-accent motion-reduce:animate-none" />
      <div>
        <p className="m-0 font-semibold">Fetching the full text…</p>
        <p className="m-0 mt-1 text-muted">Topple gets the article from Europe PMC, then Claude reads the paragraphs closest to the claim. This can take up to a minute.</p>
      </div>
    </div>
  );
}

/** Ask Claude about one link again, using the cited article's open full text. */
export default function FullTextCheck({ apiUrl, claim, doi, edge, onApply }: FullTextCheckProps) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FullTextResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      setResult(await checkFullText(apiUrl, claim, doi));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!result) {
    return (
      <div className={busy || error ? "basis-full" : undefined}>
        <Button disabled={busy} onClick={check}>{busy ? "Fetching…" : "Check the full text"}</Button>
        {busy && <Fetching />}
        {error && <p role="alert" className="m-0 mt-2 text-sm text-danger">{error}</p>}
      </div>
    );
  }
  return (
    <div role="status" className="flex basis-full flex-col gap-2 rounded-lg border border-solid border-line bg-stage p-3 text-sm">
      <p className="m-0 font-semibold">{VERDICT_WORDS[result.verdict]}</p>
      {result.quote && <blockquote className="m-0 border-0 border-l-2 border-solid border-accent pl-3 font-serif italic">{`“${result.quote}”`}</blockquote>}
      {result.reason && <p className="m-0 text-muted">{result.reason}</p>}
      {result.quote && (
        <p className="m-0 text-muted">
          {result.section ? `Found under “${result.section}”. ` : ""}Check that this is the source&apos;s own finding, not a study it repeats.
        </p>
      )}
      <p className="m-0">
        <a href={result.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">Read the article</a>
      </p>
      <div className="flex flex-wrap gap-2">
        {result.verdict !== "cant_verify" && result.quote && (
          <Button variant="primary" onClick={() => onApply([fullTextOverride([edge.from, edge.to], result.verdict, result.quote!)])}>
            Use this verdict
          </Button>
        )}
        <Button onClick={() => setResult(null)}>Close result</Button>
      </div>
    </div>
  );
}
