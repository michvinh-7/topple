import { describe, expect, test } from "vitest";
import { computeStability, type Graph } from "@topple/core";
import { fallSteps, planFall, resultsAt } from "../lib/retractionFall";
import demoJson from "../public/papers/demo.json";
import secondJson from "../public/papers/hcq.json";

const demo = demoJson as unknown as Graph;
const plan = () => planFall(demo, computeStability(demo))!;

describe("planning the replay", () => {
  test("before the retraction all three conclusions stand, after it all three fall", () => {
    const p = plan();
    for (const id of ["con_1", "con_2", "con_3"]) {
      expect(p.before.results[id].state, id).toBe("stable");
    }
    expect(p.conclusions).toEqual({ fell: 3, total: 3 });
    expect(p.notice).toBe("https://doi.org/10.1038/s41586-024-07656-x");
  });

  test("never changes the real graph", () => {
    plan();
    expect(demo.nodes.find((n) => n.id === "cit_19")!.status).toBe("retracted");
  });

  test("offers nothing when the retraction sinks no conclusion", () => {
    const g = secondJson as unknown as Graph;
    expect(planFall(g, computeStability(g))).toBeNull();
  });

  test("falls bottom up: sources, then claims, then one conclusion at a time", () => {
    const after = computeStability(demo);
    expect(fallSteps(demo, plan().before.results, after)).toEqual([
      ["cit_12", "cit_19"],
      ["clm_1", "clm_9", "clm_27"],
      ["con_1"],
      ["con_2"],
      ["con_3"],
    ]);
  });

  test("a part-way view mixes the two results step by step", () => {
    const p = plan();
    const after = computeStability(demo);
    const one = resultsAt(p, after, 1);
    expect(one.cit_19.state).toBe("fallen");
    expect(one.con_1.state).toBe("stable");
    expect(resultsAt(p, after, p.steps.length)).toEqual(after);
  });
});
