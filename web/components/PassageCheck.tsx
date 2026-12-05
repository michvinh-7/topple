"use client";

import { useId, useState } from "react";
import type { Edge, Override, Verdict } from "@topple/core";
import { checkPassage, passageOverride, type PassageResult } from "../lib/passage";
import { Button } from "./ui/button";

const MAX_PASSAGE = 6000;
const WORDS: Record<Verdict, string> = {
  supported: "Supported",
  partly: "Partly supported",
  contradicted: "Contradicted",
  cant_verify: "Can't verify",
};

export interface PassageCheckProps {
  apiUrl: string;
  claim: string;
  edge: Edge;
  onApply(ops: Override[]): void;
}

/** Ask Claude about one link again, using sentences the reader pastes from the source. */
export default function PassageCheck({ apiUrl, claim, edge, onApply }: PassageCheckProps) {
  const [open, setOpen] = useState(false);
  const [passage, setPassage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PassageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useId();

  const reset = () => {
    setOpen(false);
    setPassage("");
    setResult(null);
    setError(null);
  };

  async function check() {
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      setResult(await checkPassage(apiUrl, claim, passage));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div>
        <Button onClick={() => setOpen(true)}>Check a passage</Button>
      </div>
    );
  }
  return (
    <div className="flex basis-full flex-col gap-2 rounded-lg border border-solid border-line bg-stage p-3 text-sm">
      <label htmlFor={field} className="font-semibold">Paste a passage from this source</label>
      <textarea
        id={field}
        rows={5}
        maxLength={MAX_PASSAGE}
        value={passage}
        onChange={(e) => {
          setPassage(e.target.value);
          setResult(null);
        }}
        className="box-border w-full rounded-md border border-solid border-line bg-panel p-2 text-ink"
      />
      <p className="m-0 text-muted">The claim and your passage are sent to the AI model. Topple can&apos;t confirm the text comes from this source.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy || passage.trim() === ""} onClick={check}>
          {busy ? "Checking…" : "Check"}
        </Button>
        <Button onClick={reset}>Cancel</Button>
      </div>
      {error && <p role="alert" className="m-0 text-danger">{error}</p>}
      {result && (
        <div role="status" className="flex flex-col gap-2">
          <p className="m-0 font-semibold">{WORDS[result.verdict]}</p>
          {result.quote && <blockquote className="m-0 border-0 border-l-2 border-solid border-accent pl-3 font-serif italic">{`“${result.quote}”`}</blockquote>}
          {result.reason && <p className="m-0 text-muted">{result.reason}</p>}
          {result.verdict === "cant_verify" || !result.quote ? (
            <p className="m-0">This passage doesn&apos;t settle the claim, so nothing changes.</p>
          ) : (
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  onApply([passageOverride([edge.from, edge.to], result.verdict, result.quote!)]);
                  reset();
                }}
              >
                Use this verdict
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
