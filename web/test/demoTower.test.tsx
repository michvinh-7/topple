import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { applyOverrides, computeStability, type Graph } from "@topple/core";
import Home from "../app/page";
import demoJson from "../public/papers/demo.json";

const graph = demoJson as unknown as Graph;
const node = (id: string) => graph.nodes.find((n) => n.id === id)!;

test("the shipped tower is the real lung cancer run, with no manual changes", () => {
  expect(graph.paper).toMatchObject({ id: "demo", demo: true });
  expect(String(graph.paper.title)).toMatch(/^Leveraging circulating microbiome signatures/);
  expect(graph.overrides).toEqual([]);
  expect(graph.pulled).toEqual([]);
  expect(node("cit_19").status).toBe("retracted");
});

test("scores computed in the browser match the stored run, and all three conclusions fall", () => {
  const results = computeStability(applyOverrides(graph).graph);
  for (const n of graph.nodes) {
    const stored = graph.stability![n.id] ?? null;
    const here = results[n.id]?.score ?? null;
    // to 9 places, as the cross-language parity tests compare: averages differ in the last bit
    if (stored === null) expect(here, n.id).toBeNull();
    else expect(here, n.id).toBeCloseTo(stored, 9);
  }
  // all three are computed from the score built on the retracted study's data
  for (const id of ["con_1", "con_2", "con_3"]) expect(results[id].state, id).toBe("fallen");
});

test("the caption credits the paper, links to it and says how it was checked", async () => {
  render(await Home());
  expect(screen.queryByText(/Sample data/)).toBeNull();
  expect(screen.getByRole("link", { name: String(graph.paper.title) })).toHaveAttribute(
    "href",
    "https://doi.org/10.1186/s12967-023-04582-w",
  );
  const caption = screen.getByText(/Real Topple run/).textContent!;
  expect(caption).toContain("Zhou et al., J Transl Med 2023, CC BY 4.0");
  expect(caption).toContain("retracted after this paper was published");
  expect(caption).toContain("Checked 5 Dec 2026 with Claude Sonnet 5.5, from abstracts");
});
