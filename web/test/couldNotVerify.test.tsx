import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { computeStability, type Graph } from "@topple/core";
import Home from "../app/page";
import BlockCard from "../components/BlockCard";
import Tower from "../components/Tower";
import { couldNotVerify } from "../lib/couldNotVerify";
import { initTower } from "../lib/towerState";
import secondJson from "../public/papers/hcq.json";

const graph: Graph = {
  schema_version: 1,
  paper: { id: "t", title: "t" },
  integrity: {},
  nodes: [
    { id: "ok", layer: "citation", label: "Found 2020", status: "ok" },
    { id: "lost", layer: "citation", label: "Lost 2020", status: "unresolved" },
    { id: "read", layer: "claim", text: "Read but not settled", kind: "cited" },
    { id: "mixed", layer: "claim", text: "One source read, one lost", kind: "cited" },
    { id: "gone", layer: "claim", text: "No source found", kind: "cited" },
    { id: "holds", layer: "claim", text: "Backed claim", kind: "cited" },
    { id: "top", layer: "conclusion", text: "Rests on the unsettled claim" },
    { id: "dark", layer: "conclusion", text: "Rests on the lost claim" },
  ],
  edges: [
    { from: "ok", to: "read", role: "central", verdict: "cant_verify" },
    { from: "ok", to: "mixed", role: "central", verdict: "cant_verify" },
    { from: "lost", to: "mixed", role: "context", verdict: "cant_verify" },
    { from: "lost", to: "gone", role: "central", verdict: "cant_verify" },
    { from: "ok", to: "holds", role: "central", verdict: "supported" },
    { from: "read", to: "top", role: "central" },
    { from: "gone", to: "dark", role: "central" },
  ],
  overrides: [],
  pulled: [],
} as unknown as Graph;

describe("which unscored blocks had something to read", () => {
  test("a claim with a source that was found, and a conclusion resting on one", () => {
    expect([...couldNotVerify(graph, computeStability(graph))].sort()).toEqual(["mixed", "read", "top"]);
  });

  test("on the second example, 13 claims were read and 6 had no source found", () => {
    const second = secondJson as unknown as Graph;
    const results = computeStability(second);
    const unscored = second.nodes.filter((n) => n.layer === "claim" && results[n.id].state === "unscored");
    expect(unscored).toHaveLength(19);
    expect(couldNotVerify(second, results).size).toBe(13);
  });
});

describe("how the two are shown", () => {
  const fill = (name: RegExp) => screen.getByRole("button", { name }).querySelector("rect")!.getAttribute("fill");

  test("a read claim is purple and says so; one with no source stays grey", () => {
    const state = initTower(graph);
    render(<Tower state={state} selected={null} onSelect={() => {}} onPull={() => {}} />);
    expect(fill(/^Read but not settled — couldn't verify/)).toBe("#c3a6ee");
    expect(fill(/^No source found — unscored/)).toBe("#a3acbc");
    expect(fill(/^Backed claim — stable/)).toBe("#5fbf8a");
  });

  test("the hover text tells the two apart", () => {
    render(<Tower state={initTower(graph)} selected={null} onSelect={() => {}} onPull={() => {}} />);
    fireEvent.mouseEnter(screen.getByRole("button", { name: /^Read but not settled/ }));
    expect(screen.getByTestId("block-tip")).toHaveTextContent("Couldn't verify");
    fireEvent.mouseEnter(screen.getByRole("button", { name: /^No source found/ }));
    expect(screen.getByTestId("block-tip")).toHaveTextContent("Source not found");
  });

  test("the block panel uses the same words", () => {
    render(<BlockCard state={initTower(graph)} id="read" sinking={[]} onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={() => {}} />);
    expect(within(screen.getByRole("dialog")).getByText("couldn't verify")).toBeInTheDocument();
  });

  test("the legend lists it apart from what was not checked, and not-found is with the red blocks", async () => {
    render(await Home());
    const items = within(screen.getByRole("list", { name: "Legend states" })).getAllByRole("listitem").map((li) => li.querySelector("[data-label]")?.textContent);
    expect(items).toContain("Couldn't verify");
    expect(items).toContain("Not checked or not scored");
    expect(items).toContain("Fallen, retracted or not found");
    expect(items).not.toContain("Not found");
  });
});
