import type { FallPlan } from "../lib/retractionFall";
import { btnPrimary } from "./SiteHeader";
import { Button } from "./ui/button";

/** The button under the headline that applies the retraction, and what it did. */
export default function RetractionReplay({
  plan,
  phase,
  onPlay,
  onRewind,
  onShowAll,
}: {
  plan: FallPlan;
  phase: "before" | "falling" | "after";
  onPlay(): void;
  onRewind(): void;
  /** Set while the rest of the tower is dimmed. */
  onShowAll?(): void;
}) {
  const { fell, total } = plan.conclusions;
  const standing = plan.standing.length === total ? (total === 1 ? " The conclusion still stands." : ` All ${total} still stand.`) : "";
  const outcome = fell > 0 ? `${fell} of ${total} conclusions fell.` : `No conclusion fell.${standing}`;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 pb-2">
      {phase === "before" ? (
        <button type="button" className={`${btnPrimary} cursor-pointer font-[inherit]`} onClick={onPlay}>
          Apply the retraction
        </button>
      ) : (
        <Button onClick={onRewind}>Rewind</Button>
      )}
      {phase === "after" && onShowAll && <Button onClick={onShowAll}>Show the whole tower</Button>}
      {/* Wide screens show the finding beside this, which already says it; screen readers still hear the count. */}
      <p role="status" className="m-0 text-lg font-bold tabular-nums text-ink lg:sr-only">
        {phase === "after" ? outcome : ""}
      </p>
      {phase === "after" && plan.notice && (
        <a href={plan.notice} className="inline-flex min-h-11 items-center text-accent">
          Read the retraction notice
        </a>
      )}
    </div>
  );
}
