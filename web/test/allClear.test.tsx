import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import type { Graph } from "@topple/core";
import { computeStability } from "@topple/core";
import HistoryList from "../components/HistoryList";
import TallyPanel from "../components/TallyPanel";
import { clearHistory, loadHistory, recordPaper, summarize, updatePaper } from "../lib/history";
import { nothingChecked, tally } from "../lib/tally";
import { demo } from "./fixtures";

/** A conclusion resting on a claim that cites nothing: what a slide deck with no references gives. */
const noSources: Graph = {
  ...demo,
  nodes: demo.nodes.filter((n) => n.layer !== "citation"),
  edges: demo.edges.filter((e) => demo.nodes.find((n) => n.id === e.from)?.layer !== "citation"),
  overrides: [],
  pulled: [],
};
const scored = () => tally(noSources, computeStability(noSources));

afterEach(() => clearHistory());

describe("a paper with no sources gets no all-clear", () => {
  test("counts as nothing checked", () => {
    expect(scored().sources).toBe(0);
    expect(scored().conclusions).toBeGreaterThan(0);
    expect(nothingChecked(scored())).toBe(true);
  });

  test("an empty tower still being built is not called checked or unchecked", () => {
    expect(nothingChecked({ ...scored(), conclusions: 0, claims: 0 })).toBe(false);
  });

  test("the summary panel says why", () => {
    render(<TallyPanel tally={{ ...scored(), conclusionsAtRisk: 0 }} />);
    expect(screen.getByText("No sources found, so nothing was checked")).toBeInTheDocument();
    expect(screen.queryByText("No conclusions at risk")).toBeNull();
  });

  test("History says the same, not a green all-clear", () => {
    recordPaper({ id: "p_1", title: "Slides", source: "pdf", createdAt: Date.now(), status: "done" });
    updatePaper("p_1", { ...summarize(noSources, computeStability(noSources)), atRisk: 0 });
    render(<HistoryList />);
    expect(screen.getByText("No sources found, so nothing was checked")).toBeInTheDocument();
    expect(screen.queryByText("No conclusions at risk")).toBeNull();
  });

  test("History also says it when no source could be looked up", () => {
    const lost: Graph = { ...demo, nodes: demo.nodes.map((n) => (n.layer === "citation" ? { ...n, status: "unresolved" } : n)) as Graph["nodes"] };
    recordPaper({ id: "p_2", title: "Lost", source: "pdf", createdAt: Date.now(), status: "done" });
    updatePaper("p_2", { ...summarize(lost, computeStability(lost)), atRisk: 0 });
    render(<HistoryList />);
    expect(screen.getByText("Nothing could be checked")).toBeInTheDocument();
  });

  test("a later check that did look sources up drops the note", () => {
    recordPaper({ id: "p_3", title: "Again", source: "pdf", createdAt: Date.now(), status: "done" });
    updatePaper("p_3", summarize(noSources, computeStability(noSources)));
    updatePaper("p_3", summarize(demo, computeStability(demo)));
    expect(loadHistory()[0].note).toBeUndefined();
  });
});
