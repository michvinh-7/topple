import { useCallback, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { planFall, resultsAt } from "./retractionFall";
import type { TowerState } from "./towerState";

/** Pause before each step after the first: claims, then the conclusions one by one. */
const WAITS_MS = [600, 700, 450];

export function useRetractionFall(tower: TowerState, enabled: boolean) {
  // Only for the check as it came out: once the reader changes the tower, their view is the real one.
  const untouched = (tower.graph.overrides ?? []).length === 0 && (tower.graph.pulled ?? []).length === 0;
  const plan = useMemo(
    () => (enabled && untouched ? planFall(tower.graph, tower.results) : null),
    [enabled, untouched, tower.graph, tower.results],
  );
  // null = not started (the "before" view); otherwise the number of steps shown.
  const [done, setDone] = useState<number | null>(null);
  const reduced = useReducedMotion() ?? false;
  const total = plan?.steps.length ?? 0;

  useEffect(() => {
    if (done === null || done >= total) return;
    const wait = WAITS_MS[Math.min(done - 1, WAITS_MS.length - 1)];
    const timer = setTimeout(() => setDone(done + 1), wait);
    return () => clearTimeout(timer);
  }, [done, total]);

  const play = useCallback(() => setDone(reduced ? total : 1), [reduced, total]);
  const skip = useCallback(() => setDone(total), [total]);
  const rewind = useCallback(() => setDone(null), []);

  const phase = !plan ? "off" : done === null ? "before" : done < total ? "falling" : "after";
  const view: TowerState =
    phase === "before"
      ? { ...tower, graph: plan!.before.graph, results: plan!.before.results }
      : phase === "falling"
        ? { ...tower, results: resultsAt(plan!, tower.results, done!) }
        : tower;

  return { plan, phase, view, play, skip, rewind } as const;
}
