"use client";

import { useId, useState } from "react";
import type { Override } from "@topple/core";
import { GREEN_WARNING, greyOps, suggestion, type GreyAction } from "../lib/greyPassage";
import { checkPassage, type PassageResult } from "../lib/passage";
import { VERDICT_WORDS } from "../lib/verdictWords";
import { Button } from "./ui/button";
import { Hint } from "./ui/tooltip";

const MAX_PASSAGE = 6000;

const ACTION_WORDS: Record<GreyAction, string> = {
  green: "Turn it green",
  yellow: "Turn it yellow",
  remove: "Remove it from the tower",
};

export interface GreyPassageProps {
  apiUrl: string;
  /** The grey source. */
  id: string;
  /** The claims this source backs: the passage is graded against the one you pick. */
  claims: { id: string; text: string }[];
  onApply(ops: Override[]): void;
  onPull(id: string): void;
}

/**
 * A source Topple couldn't match has no score. Paste a passage from it, see what Topple makes of it, and choose what the
 * tower should do: a colour, or take it out. Topple suggests; the reader decides, and the choice is logged as theirs.
 */
export default function GreyPassage({ apiUrl, id, claims, onApply, onPull }: GreyPassageProps) {
  const [open, setOpen] = useState(false);
  const [claimId, setClaimId] = useState(claims[0]?.id ?? "");
  const [passage, setPassage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PassageResult | null>(null);
  const [applied, setApplied] = useState<GreyAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useId();
  const pick = useId();
  const claim = claims.find((c) => c.id === claimId) ?? claims[0];

  const reset = () => {
    setOpen(false);
    setPassage("");
    setResult(null);
    setApplied(null);
    setError(null);
  };

  async function check() {
    if (!claim) return;
    setBusy(true);
    setResult(null);
    setApplied(null);
    setError(null);
    try {
      setResult(await checkPassage(apiUrl, claim.text, passage));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function choose(action: GreyAction) {
    if (!result) return;
    if (action === "remove") onPull(id);
    else if (claim) onApply(greyOps(id, claim.id, action, result));
    setApplied(action);
  }

  if (!claim) return null;
  if (!open) return <Button onClick={() => setOpen(true)}>Check a passage</Button>;

  const suggested = result ? suggestion(result.verdict) : null;
  const button = (action: GreyAction) => {
    const b = (
      <Button
        key={action}
        variant={action === suggested ? "primary" : "secondary"}
        disabled={applied !== null}
        onClick={() => choose(action)}
        aria-describedby={action === "green" ? `${field}-warn` : undefined}
      >
        {ACTION_WORDS[action]}
        {action === suggested && <span className="text-xs font-normal opacity-80">(suggested)</span>}
      </Button>
    );
    return action === "green" ? (
      <Hint key={action} text={GREEN_WARNING}>
        {b}
      </Hint>
    ) : (
      b
    );
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-solid border-line bg-stage p-3 text-sm">
      {claims.length > 1 && (
        <>
          <label htmlFor={pick} className="font-semibold">Which claim should the passage back?</label>
          <select
            id={pick}
            value={claimId}
            onChange={(e) => {
              setClaimId(e.target.value);
              setResult(null);
              setApplied(null);
            }}
            className="box-border w-full rounded-md border border-solid border-line bg-panel p-2 text-ink"
          >
            {claims.map((c) => (
              <option key={c.id} value={c.id}>
                {c.text.length > 90 ? `${c.text.slice(0, 90)}…` : c.text}
              </option>
            ))}
          </select>
        </>
      )}
      {claims.length === 1 && <p className="m-0 text-muted">Checked against the claim this source backs: “{claim.text.length > 160 ? `${claim.text.slice(0, 160)}…` : claim.text}”</p>}
      <label htmlFor={field} className="font-semibold">Paste a passage from this source</label>
      <textarea
        id={field}
        rows={5}
        maxLength={MAX_PASSAGE}
        value={passage}
        onChange={(e) => {
          setPassage(e.target.value);
          setResult(null);
          setApplied(null);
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
          <p className="m-0 font-semibold">{VERDICT_WORDS[result.verdict]}</p>
          {result.quote && <blockquote className="m-0 border-0 border-l-2 border-solid border-accent pl-3 font-serif italic">{`“${result.quote}”`}</blockquote>}
          {result.reason && <p className="m-0 text-muted">{result.reason}</p>}
          <p className="m-0 font-semibold">What should the tower do with this source?</p>
          <div className="flex flex-wrap gap-2">{(["green", "yellow", "remove"] as GreyAction[]).map(button)}</div>
          <p id={`${field}-warn`} className="m-0 text-muted">
            Turning it green: {GREEN_WARNING} Your choice is logged as yours, with the passage&apos;s quote as the reason, and the claim you picked takes Topple&apos;s verdict.
          </p>
          {applied && <p className="m-0 font-semibold">{applied === "remove" ? "Removed. Restore it from this card." : "Done. The change is in the log below."}</p>}
        </div>
      )}
    </div>
  );
}
