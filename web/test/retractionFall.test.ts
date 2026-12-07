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

  test("shows what a retraction knocks down even when the conclusion stays up", () => {
    const g = secondJson as unknown as Graph;
    const p = planFall(g, computeStability(g))!;
    expect(p.conclusions).toEqual({ fell: 0, total: 1 });
    expect(p.steps).toEqual([["cit_19"], ["clm_28", "clm_31"]]);
    expect(p.standing).toEqual(["con_1"]);
  });

  test("offers nothing when the retraction moves no claim or conclusion", () => {
    const alone = { ...demo, edges: demo.edges.filter((e) => e.from !== "cit_19" && e.from !== "cit_12") };
    expect(planFall(alone, computeStability(alone))).toBeNull();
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
