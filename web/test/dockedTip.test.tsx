import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import PaperView from "../components/PaperView";
import { demo } from "./fixtures";

/** A window of the given width, as far as media queries go. */
const width = (px: number) =>
  vi.stubGlobal("matchMedia", (q: string) => {
    const min = /min-width:\s*(\d+)/.exec(q);
    const max = /max-width:\s*(\d+)/.exec(q);
    return { matches: (!min || px >= +min[1]) && (!max || px <= +max[1]) && Boolean(min || max), addEventListener() {}, removeEventListener() {} };
  });
const block = () => screen.getAllByRole("button", { name: /^Sung|retracted|wobbling|stable/i })[0];
const slot = () => document.querySelector("[data-tip-slot]");

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("reading a block on the home page", () => {
  test("on a wide screen its words go in the row above the tower, not over the blocks", async () => {
    width(1440);
    render(<PaperView graph={demo} compact />);
    await userEvent.hover(block());
    const tip = screen.getByTestId("block-tip");
    expect(slot()).toContainElement(tip);
    expect(tip).toHaveAttribute("data-docked", "true");
    await userEvent.unhover(block());
    expect(screen.queryByTestId("block-tip")).toBeNull();
  });

  test("floats by the block when that row has scrolled out of sight", async () => {
    width(1440);
    render(<PaperView graph={demo} compact />);
    vi.spyOn(slot()!, "getBoundingClientRect").mockReturnValue({ top: -200 } as DOMRect);
    await userEvent.hover(block());
    expect(slot()).not.toContainElement(screen.getByTestId("block-tip"));
  });

  test("floats by the block on a narrower screen", async () => {
    width(800);
    render(<PaperView graph={demo} compact />);
    await userEvent.hover(block());
    expect(slot()).not.toContainElement(screen.getByTestId("block-tip"));
  });

  test("a paper's own page keeps the floating box", async () => {
    width(1440);
    render(<PaperView graph={demo} />);
    expect(slot()).toBeNull();
    await userEvent.hover(block());
    expect(screen.getByTestId("block-tip")).not.toHaveAttribute("data-docked");
  });
});
