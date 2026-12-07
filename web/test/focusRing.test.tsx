import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import type { GraphNode } from "@topple/core";
import Block from "../components/Block";

const css = readFileSync("app/globals.css", "utf8");
const long: GraphNode = { id: "k", layer: "claim", kind: "own_data", text: "A claim far longer than its block. ".repeat(6) };

test("the focus ring is drawn around the block, not around its clipped label", () => {
  render(
    <svg>
      <Block box={{ id: "k", layer: "claim", x: 100, y: 50, w: 72, h: 44 }} node={long} result={{ score: 1, state: "stable" }}
        selected={false} dimmed={false} highlighted={false} onSelect={() => {}} onPull={() => {}} onHover={() => {}} />
    </svg>,
  );
  const ring = document.querySelector("rect[data-focus-ring]")!;
  expect(["x", "y", "width", "height"].map((a) => Number(ring.getAttribute(a)))).toEqual([97, 47, 78, 50]);
  expect(ring).toHaveClass("focus-ring");
});

// A CSS outline on the group would span its bounding box, which includes the whole unclipped label.
test("the group itself has no outline, and the ring shows only for keyboard focus", () => {
  expect(css).toMatch(/\.block:focus-visible \{ outline: none; \}/);
  expect(css).toMatch(/\.focus-ring \{ display: none;/);
  expect(css).toMatch(/\.block:focus-visible \.focus-ring \{ display: inline; \}/);
});

// Safari outlines a clicked SVG group on plain :focus, so hiding it only for keyboard focus is not enough.
test("a clicked block gets no browser outline either", () => {
  expect(css).toMatch(/\.block:focus, \.block:focus-visible \{ outline: none; \}/);
});
