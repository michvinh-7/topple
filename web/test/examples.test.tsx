import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { computeStability, pull, type Graph } from "@topple/core";
import Home from "../app/page";
import { DEMO_PAPER, SECOND_PAPER } from "../lib/site";
import secondJson from "../public/papers/hcq.json";

const second = secondJson as unknown as Graph;
const node = (id: string) => second.nodes.find((n) => n.id === id)!;
const tab = (name: string) => screen.getByRole("button", { name });

describe("the second example's data", () => {
  test("is the saved run with no manual changes and no hidden-text flag", () => {
    expect(second.paper).toMatchObject({ id: "p_hcqexample01", demo: true });
    expect(second.overrides).toEqual([]);
    expect(second.pulled).toEqual([]);
    expect(second.integrity).toEqual({ status: "clean", hidden_text: [] });
  });

  test("scores computed in the browser match the stored run", () => {
    const results = computeStability(second);
    for (const n of second.nodes) {
      const stored = second.stability![n.id] ?? null;
      const here = results[n.id]?.score ?? null;
      if (stored === null) expect(here, n.id).toBeNull();
      else expect(here, n.id).toBeCloseTo(stored, 9);
    }
  });

  test("backs its finding: the conclusion holds beside a retraction used only as background", () => {
    expect(second.nodes.filter((n) => n.layer === "conclusion")).toHaveLength(1);
    expect(computeStability(second).con_1.state).toBe("stable");
    const retracted = second.nodes.filter((n) => n.layer === "citation" && n.status === "retracted");
    expect(retracted).toHaveLength(1);
    const uses = second.edges.filter((e) => e.from === retracted[0].id);
    expect(uses.length).toBeGreaterThan(0);
    expect(uses.every((e) => e.role === "context")).toBe(true);
  });

  test("backs its finding: pulling the trial's own result makes the conclusion fall", () => {
    expect(node("clm_18")).toMatchObject({ kind: "own_data" });
    expect(String(node("clm_18").text)).toMatch(/1\.6%.*9\.2%/);
    expect(computeStability(pull(second, "clm_18")).con_1.state).toBe("fallen");
  });
});

describe("the example tabs", () => {
  test("start on the first example", async () => {
    render(await Home());
    expect(tab(DEMO_PAPER.tab)).toHaveAttribute("aria-pressed", "true");
    expect(tab(SECOND_PAPER.tab)).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(SECOND_PAPER.finding)).toBeNull();
  });

  test("show the second paper's tower, finding and credit, and keep focus on the tab", async () => {
    render(await Home());
    await userEvent.click(tab(SECOND_PAPER.tab));
    expect(tab(SECOND_PAPER.tab)).toHaveAttribute("aria-pressed", "true");
    expect(tab(SECOND_PAPER.tab)).toHaveFocus();
    // Like the first example, it opens before the retraction; the finding is what applying it shows.
    expect(screen.getByText("Before the retraction, the conclusion stands.")).toBeInTheDocument();
    expect(screen.queryByText(DEMO_PAPER.finding)).toBeNull();
    expect(screen.getByText(/^33 sources/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: String(second.paper.title) })).toHaveAttribute("href", SECOND_PAPER.url);
    const caption = screen.getByText(/Real Topple run/).textContent!;
    expect(caption).toContain("Rojas-Serrano et al., PLOS ONE 2022, CC BY 4.0");
    expect(caption).toContain("Checked 5 Dec 2026 with Claude Sonnet 5.5, from abstracts");
  });

  test("start each example afresh, so a pull does not follow the reader across", async () => {
    render(await Home());
    await userEvent.dblClick(screen.getAllByRole("button", { name: /^Sung 2021/ })[0]);
    expect(screen.queryByText(DEMO_PAPER.finding)).toBeNull();
    await userEvent.click(tab(SECOND_PAPER.tab));
    expect(screen.getByText("Before the retraction, the conclusion stands.")).toBeInTheDocument();
    await userEvent.click(tab(DEMO_PAPER.tab));
    // Afresh means before the retraction again, with the replay ready.
    expect(screen.getByRole("button", { name: "Apply the retraction" })).toBeInTheDocument();
  });
});

test("only the two examples are tabs; every way to check a paper leads to the check page", async () => {
  render(await Home());
  expect(screen.queryByRole("link", { name: "Your paper" })).toBeNull();
  const links = screen.getAllByRole("link", { name: /^Check (a|your|your own) paper/ });
  expect(links).toHaveLength(4); // the header, the hero, under the demo, and the closing band
  for (const l of links) expect(l).toHaveAttribute("href", "/check");
});
