import { act, fireEvent, render, screen } from "@testing-library/react";
import { computeStability, type Graph } from "@topple/core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import PaperView from "../components/PaperView";
import { planCheck } from "../lib/checkReplay";

const source = (id: string, label: string, status: string) => ({ id, layer: "citation", label, status });
const claim = (id: string) => ({ id, layer: "claim", kind: "cited", text: `${id} text` });
const end = (id: string) => ({ id, layer: "conclusion", text: `${id} text` });
const link = (from: string, to: string, verdict?: string, role = "central") => ({ from, to, role, ...(verdict ? { verdict } : {}) });

// A retracted source cited only as background, and a source that only partly supports the claim under con_1.
const graph = {
  paper: { id: "t" },
  integrity: {},
  nodes: [
    source("cit_bg", "Bad 2020", "retracted"),
    source("cit_part", "Part 2019", "ok"),
    source("cit_good", "Good 2018", "ok"),
    claim("clm_bg"),
    claim("clm_main"),
    claim("clm_ok"),
    end("con_1"),
    end("con_2"),
  ],
  edges: [
    link("cit_bg", "clm_bg", "cant_verify", "context"),
    link("cit_part", "clm_main", "partly"),
    link("cit_good", "clm_ok", "supported"),
    link("clm_main", "con_1"),
    link("clm_ok", "con_2"),
  ],
} as unknown as Graph;
const plan = () => planCheck(graph, computeStability(graph))!;

describe("planning the replay", () => {
  test("starts with nothing wobbling or fallen; what can't be checked stays unscored", () => {
    expect(Object.values(plan().before.results).filter((r) => r.state === "wobbling" || r.state === "fallen")).toEqual([]);
    expect(plan().before.results.clm_bg.state).toBe("unscored");
  });

  test("changes sources, then claims, then conclusions", () => {
    expect(plan().steps).toEqual([["cit_bg"], ["clm_bg", "clm_main"], ["con_1"]]);
  });

  test("joins each change to its cause, including a source that only partly supports", () => {
    expect([...plan().links].sort()).toEqual(["cit_bg>clm_bg", "cit_part>clm_main", "clm_main>con_1"]);
    expect([...plan().focus].sort()).toEqual(["cit_bg", "cit_part", "clm_bg", "clm_main", "con_1"]);
  });

  test("when a conclusion changed, lines tell only its story and the retraction's", () => {
    const busy = {
      ...graph,
      nodes: [...graph.nodes, source("cit_side", "Side 2017", "ok"), claim("clm_side")],
      edges: [...graph.edges, link("cit_side", "clm_side", "partly")],
    } as unknown as Graph;
    const p = planCheck(busy, computeStability(busy))!;
    expect(p.steps.flat()).toContain("clm_side");
    expect([...p.links].sort()).toEqual(["cit_bg>clm_bg", "cit_part>clm_main", "clm_main>con_1"]);
  });

  test("when no conclusion changed, only the retraction draws lines", () => {
    const quiet = { ...graph, edges: graph.edges.filter((e) => e.from !== "clm_main") } as unknown as Graph;
    const p = planCheck(quiet, computeStability(quiet))!;
    expect(p.steps.flat()).toContain("clm_main");
    expect([...p.links]).toEqual(["cit_bg>clm_bg"]);
  });

  test("counts the conclusions, and says when the retraction alone moved none", () => {
    expect(plan().summary).toBe("1 of 2 conclusions wobbles. None fell. The retraction on its own changes no conclusion.");
  });

  test("there is nothing to replay when everything holds", () => {
    const sound = { ...graph, nodes: graph.nodes.filter((n) => n.id !== "cit_bg"), edges: graph.edges.filter((e) => e.from !== "cit_bg").map((e) => (e.verdict ? { ...e, verdict: "supported" as const } : e)) };
    expect(planCheck(sound, computeStability(sound))).toBeNull();
  });
});

const state = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}.* — (stable|wobbling|fallen)`) }).getAttribute("aria-label")!.split(" — ").pop();
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const finish = () => {
  for (let i = 0; i < 6; i++) act(() => void vi.advanceTimersByTime(1500));
};

describe("replaying on a paper's page", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(<PaperView graph={graph} />);
  });
  afterEach(() => vi.useRealTimers());

  test("opens on the real result, with a replay on offer", () => {
    expect(state("Bad 2020")).toBe("fallen");
    expect(screen.getByRole("button", { name: "Replay the check" })).toBeInTheDocument();
  });

  test("stands everything up, then lets it come down", () => {
    click("Replay the check");
    expect(state("Bad 2020")).toBe("stable");
    expect(screen.getByRole("status")).toHaveTextContent("If every source held up");
    finish();
    expect(state("Bad 2020")).toBe("fallen");
    expect(screen.getByRole("status")).toHaveTextContent("1 of 2 conclusions wobbles.");
    expect(document.querySelectorAll("[data-cause-link]")).toHaveLength(3);
  });

  test("can skip to the result, replay again and show the whole tower", () => {
    click("Replay the check");
    click("Skip to the result");
    expect(state("Bad 2020")).toBe("fallen");
    click("Show the whole tower");
    expect(document.querySelectorAll("[data-cause-link]")).toHaveLength(0);
    click("Replay again");
    expect(state("Bad 2020")).toBe("stable");
  });

  test("steps aside once the reader pulls a block", () => {
    fireEvent.doubleClick(screen.getByRole("button", { name: /^Good 2018/ }));
    expect(screen.queryByRole("button", { name: /Replay/ })).toBeNull();
  });
});
