"use client";

import { useId, useState } from "react";
import type { Edge, Override } from "@topple/core";
import { argueOverride, checkArgument, type ArgueResult } from "../lib/passage";
import { VERDICT_WORDS } from "../lib/verdictWords";
import { Button } from "./ui/button";

const MAX_ARGUMENT = 1500;

export interface ArgueBoxProps {
  apiUrl: string;
  claim: string;
  doi: string;
  edge: Edge;
  onApply(ops: Override[]): void;
}

/** Dispute one link's verdict. Topple re-reads the source with the reader's reasoning and answers; the verdict
 *  moves only if a sentence of the source backs it, so the argument itself is never evidence. */
export default function ArgueBox({ apiUrl, claim, doi, edge, onApply }: ArgueBoxProps) {
  const [open, setOpen] = useState(false);
  const [argument, setArgument] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ArgueResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useId();

  const reset = () => {
    setOpen(false);
    setArgument("");
    setResult(null);
    setError(null);
  };

  async function send() {
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      setResult(await checkArgument(apiUrl, claim, doi, argument.trim(), edge.verdict ?? undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div>
        <Button onClick={() => setOpen(true)}>Argue this</Button>
      </div>
    );
  }
  return (
    <div className="flex basis-full flex-col gap-2 rounded-lg border border-solid border-line bg-stage p-3 text-sm">
      <label htmlFor={field} className="font-semibold">Say what you think this source says</label>
      <textarea
        id={field}
        rows={4}
        maxLength={MAX_ARGUMENT}
        value={argument}
        disabled={busy}
        onChange={(e) => setArgument(e.target.value)}
        placeholder="For example: the abstract says the treatment raised scores in adults, which is the claim."
        className="box-border w-full resize-y rounded-md border border-solid border-line bg-card p-2 font-sans text-sm"
      />
      <p className="m-0 text-muted">Topple reads the abstract again with your reasoning. Your word alone can&apos;t change the verdict; a sentence from the source has to back it.</p>
      {busy && (
        <div role="status" className="flex items-center gap-3">
          <span data-spinner aria-hidden="true" className="box-border size-4 shrink-0 animate-spin rounded-full border-2 border-solid border-line border-t-accent motion-reduce:animate-none" />
          <span className="font-semibold">Weighing your argument…</span>
        </div>
      )}
      {error && <p role="alert" className="m-0 text-danger">{error}</p>}
      {result && (
        <div role="status" className="flex flex-col gap-2 rounded-md border border-solid border-line bg-card p-3">
          <p className="m-0 font-semibold">{VERDICT_WORDS[result.verdict]}</p>
          <p className="m-0">{result.reply}</p>
          {result.quote && (
            <>
              <blockquote className="m-0 border-0 border-l-2 border-solid border-accent pl-3 font-serif italic">{`“${result.quote}”`}</blockquote>
              <p className="m-0 text-muted">Check the quote against the source before you use it.</p>
            </>
          )}
          {result.verdict !== "cant_verify" && result.quote && (
            <div>
              <Button variant="primary" onClick={() => onApply([argueOverride([edge.from, edge.to], result.verdict, result.quote!)])}>
                Use this verdict
              </Button>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy || !argument.trim()} onClick={send}>{busy ? "Sending…" : "Send"}</Button>
        <Button onClick={reset}>Close</Button>
      </div>
    </div>
  );
}
