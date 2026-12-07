import type { CheckPlan } from "../lib/checkReplay";
import { btnPrimary } from "./SiteHeader";
import { Button } from "./ui/button";

/** Sits just above a paper's tower: starts the replay, says what it shows, and gets out of the way. */
export default function CheckReplay({
  plan,
  phase,
  onPlay,
  onSkip,
  onShowAll,
}: {
  plan: CheckPlan;
  phase: "idle" | "before" | "falling" | "after";
  onPlay(): void;
  onSkip(): void;
  /** Set while the rest of the tower is dimmed. */
  onShowAll?(): void;
}) {
  const running = phase === "before" || phase === "falling";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 pt-4 md:px-5">
      {running ? (
        <Button onClick={onSkip}>Skip to the result</Button>
      ) : (
        <button type="button" className={`${btnPrimary} cursor-pointer font-[inherit]`} onClick={onPlay}>
          {phase === "after" ? "Replay again" : "Replay the check"}
        </button>
      )}
      {onShowAll && <Button onClick={onShowAll}>Show the whole tower</Button>}
      <p role="status" className="m-0 min-w-0 flex-[1_1_18em] text-[17px] font-semibold leading-snug text-ink">
        {phase === "before" ? "If every source held up, this is the tower." : phase === "falling" ? "Applying what the check found…" : phase === "after" ? plan.summary : ""}
      </p>
      {phase === "after" && plan.notice && (
        <a href={plan.notice} className="inline-flex min-h-11 items-center text-accent">
          Read the retraction notice
        </a>
      )}
    </div>
  );
}
