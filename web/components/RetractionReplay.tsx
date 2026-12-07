import type { FallPlan } from "../lib/retractionFall";
import { btnPrimary } from "./SiteHeader";
import { Button } from "./ui/button";

/** The button under the headline that applies the retraction, and what it did. */
export default function RetractionReplay({
  plan,
  phase,
  onPlay,
  onRewind,
}: {
  plan: FallPlan;
  phase: "before" | "falling" | "after";
  onPlay(): void;
  onRewind(): void;
}) {
  const { fell, total } = plan.conclusions;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 pb-4">
      {phase === "before" ? (
        <button type="button" className={`${btnPrimary} cursor-pointer font-[inherit]`} onClick={onPlay}>
          Apply the retraction
        </button>
      ) : (
        <Button onClick={onRewind}>Rewind</Button>
      )}
      <p role="status" className="m-0 text-lg font-bold tabular-nums text-ink">
        {phase === "after" ? `${fell} of ${total} conclusions fell.` : ""}
      </p>
      {phase === "after" && plan.notice && (
        <a href={plan.notice} className="inline-flex min-h-11 items-center text-accent">
          Read the retraction notice
        </a>
      )}
    </div>
  );
}
