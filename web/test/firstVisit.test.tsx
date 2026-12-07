import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { compareDocumentPosition } from "./order";
import { sinkingSources, type Graph } from "@topple/core";
import Home from "../app/page";
import BlockCard from "../components/BlockCard";
import Legend from "../components/Legend";
import { DEMO_PAPER } from "../lib/site";
import { initTower } from "../lib/towerState";
import demoJson from "../public/papers/demo.json";

const demo = demoJson as Graph;

describe("the demo's finding", () => {
  test("is one sentence above the tower", async () => {
    render(await Home());
    // The finding itself appears once the retraction is applied (retractionReplay.test.tsx).
    const headline = screen.getByText("Before the retraction, all 3 conclusions stand.");
    expect(compareDocumentPosition(headline, screen.getByRole("group", { name: "Evidence tower" }))).toBe("before");
  });

  test("matches the data: one retracted study sinks all three conclusions", () => {
    const state = initTower(demo);
    const conclusions = demo.nodes.filter((n) => n.layer === "conclusion");
    expect(conclusions).toHaveLength(3);
    const causes = conclusions.flatMap((c) => {
      expect(state.results[c.id].state).toBe("fallen");
      return sinkingSources(state.graph, state.results, c.id);
    });
    const studies = new Set(causes.map((id) => demo.nodes.find((n) => n.id === id)!));
    expect([...studies].every((s) => s.status === "retracted")).toBe(true);
    expect(new Set([...studies].map((s) => s.doi)).size).toBe(1);
    expect(DEMO_PAPER.finding).toMatch(/a study it relies on was retracted\. all 3 conclusions fall\.$/i);
  });

  test("gives way to the counts once the reader pulls a block", async () => {
    render(await Home());
    await userEvent.dblClick(screen.getAllByRole("button", { name: /^Sung 2021/ })[0]);
    expect(screen.queryByText(DEMO_PAPER.finding)).toBeNull();
    expect(screen.getByText(/^60 sources, 2 retracted/)).toBeInTheDocument();
  });
});

test("the block panel says what sank a block before listing its evidence", () => {
  const state = initTower(demo);
  render(
    <BlockCard state={state} id="con_1" sinking={sinkingSources(state.graph, state.results, "con_1")}
      onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={() => {}} />,
  );
  const sank = screen.getByRole("heading", { name: "What sank it" });
  expect(compareDocumentPosition(sank, screen.getByRole("heading", { name: "Evidence" }))).toBe("before");
});

test("the legend wraps instead of scrolling sideways on a phone", () => {
  render(<Legend />);
  const classes = screen.getByRole("list", { name: "Legend states" }).className.split(" ");
  expect(classes).toContain("flex-wrap");
  expect(classes).not.toContain("overflow-x-auto");
});

test("the list of tower actions starts collapsed", async () => {
  const { container } = render(await Home());
  const details = container.querySelector("section#how details") as HTMLDetailsElement;
  expect(details.open).toBe(false);
  expect(within(details.querySelector("summary") as HTMLElement).getByRole("heading", { name: "What you can do in the tower" })).toBeInTheDocument();
});
