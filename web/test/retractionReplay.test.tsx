import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Home from "../app/page";
import { DEMO_PAPER, SECOND_PAPER } from "../lib/site";

const BEFORE = "Before the retraction, all 3 conclusions stand.";
const conclusionStates = () =>
  screen
    .getAllByRole("button", { name: /— (stable|fallen)/ })
    .filter((b) => b.getAttribute("data-id")?.startsWith("con_"))
    .map((b) => b.getAttribute("aria-label")!.split(" — ").pop());
const apply = () => fireEvent.click(screen.getByRole("button", { name: "Apply the retraction" }));
// One act per step: each step schedules the next only after React has rendered it.
const finish = () => {
  for (let i = 0; i < 6; i++) act(() => void vi.advanceTimersByTime(1000));
};

describe("the home page replay", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    render(await Home());
  });
  afterEach(() => vi.useRealTimers());

  test("opens with the conclusions standing", () => {
    expect(screen.getByText(BEFORE)).toBeInTheDocument();
    expect(screen.queryByText(DEMO_PAPER.finding)).toBeNull();
    expect(conclusionStates()).toEqual(["stable", "stable", "stable"]);
  });

  test("applying the retraction drops sources first and conclusions last", () => {
    apply();
    expect(conclusionStates()).toEqual(["stable", "stable", "stable"]);
    expect(screen.getAllByRole("button", { name: /^Poore 2020 — fallen/ }).length).toBeGreaterThan(0);
    finish();
    expect(conclusionStates()).toEqual(["fallen", "fallen", "fallen"]);
  });

  test("ends on the count, the finding and the real notice", () => {
    apply();
    finish();
    expect(screen.getByRole("status")).toHaveTextContent("3 of 3 conclusions fell.");
    expect(screen.getByText(DEMO_PAPER.finding)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the retraction notice" })).toHaveAttribute(
      "href",
      "https://doi.org/10.1038/s41586-024-07656-x",
    );
  });

  test("can be rewound and played again", () => {
    apply();
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Rewind" }));
    expect(conclusionStates()).toEqual(["stable", "stable", "stable"]);
    apply();
    finish();
    expect(conclusionStates()).toEqual(["fallen", "fallen", "fallen"]);
  });

  test("touching the tower first skips to the real result", () => {
    fireEvent.click(screen.getAllByRole("button", { name: /^Sung 2021/ })[0]);
    expect(conclusionStates()).toEqual(["fallen", "fallen", "fallen"]);
    expect(screen.queryByText(BEFORE)).toBeNull();
  });

  test("steps aside once the reader pulls a block", () => {
    fireEvent.doubleClick(screen.getAllByRole("button", { name: /^Sung 2021/ })[0]);
    expect(screen.queryByRole("button", { name: /Apply the retraction|Rewind/ })).toBeNull();
    expect(conclusionStates()).toEqual(["fallen", "fallen", "fallen"]);
  });

  test("the second example replays too, and ends with its conclusion still standing", () => {
    fireEvent.click(screen.getByRole("button", { name: "Retraction, still standing" }));
    expect(screen.getByText("Before the retraction, the conclusion stands.")).toBeInTheDocument();
    apply();
    finish();
    expect(screen.getByRole("status")).toHaveTextContent("No conclusion fell. The conclusion still stands.");
    expect(conclusionStates()).toEqual(["stable"]);
    expect(screen.getByText(SECOND_PAPER.finding)).toBeInTheDocument();
    expect(screen.getByText(/^33 sources, 1 retracted/)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-cause-link]")).toHaveLength(2);
    expect(document.querySelector('[data-id="con_1"]')).not.toHaveAttribute("data-dimmed", "true");
  });
});
