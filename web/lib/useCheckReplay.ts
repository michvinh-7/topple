import { useCallback, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { planCheck } from "./checkReplay";
import type { TowerState } from "./towerState";

/** The first wait is longer, so the standing tower can be taken in before anything moves. */
const WAITS_MS = [1200, 700, 700, 500];

export function useCheckReplay(tower: TowerState, enabled: boolean) {
  const untouched = (tower.graph.overrides ?? []).length === 0 && (tower.graph.pulled ?? []).length === 0;
  const plan = useMemo(
    () => (enabled && untouched ? planCheck(tower.graph, tower.results) : null),
    [enabled, untouched, tower.graph, tower.results],
  );
  // null = not replaying (the real result); otherwise the number of steps shown.
  const [done, setDone] = useState<number | null>(null);
  const reduced = useReducedMotion() ?? false;
  const total = plan?.steps.length ?? 0;

  useEffect(() => {
    if (done === null || done >= total) return;
    const timer = setTimeout(() => setDone(done + 1), WAITS_MS[Math.min(done, WAITS_MS.length - 1)]);
    return () => clearTimeout(timer);
  }, [done, total]);

  const play = useCallback(() => setDone(reduced ? total : 0), [reduced, total]);
  const skip = useCallback(() => setDone((d) => (d === null ? null : total)), [total]);
  const stop = useCallback(() => setDone(null), []);

  const phase = !plan ? "off" : done === null ? "idle" : done === 0 ? "before" : done < total ? "falling" : "after";
  let view: TowerState = tower;
  if (plan && phase === "before") view = { ...tower, graph: plan.before.graph, results: plan.before.results };
  if (plan && phase === "falling") {
    const results = { ...plan.before.results };
    for (const id of plan.steps.slice(0, done!).flat()) results[id] = tower.results[id];
    view = { ...tower, results };
  }

  return { plan, phase, view, play, skip, stop } as const;
}
