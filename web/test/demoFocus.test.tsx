import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Home from "../app/page";
import LivePage from "../app/live/page";
import SiteHeader from "../components/SiteHeader";

const CHAIN = ["cit_12", "cit_19", "clm_1", "clm_27", "clm_9", "con_1", "con_2", "con_3"];
const blocks = () => [...document.querySelectorAll<SVGGElement>("g.block")];
const lit = () => blocks().filter((b) => b.dataset.dimmed !== "true").map((b) => b.dataset.id!).sort();
const links = () => document.querySelectorAll("[data-cause-link]").length;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const finish = () => {
  for (let i = 0; i < 6; i++) act(() => void vi.advanceTimersByTime(1000));
};

test("the home headline says what to do", async () => {
  render(await Home());
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pull a bad source.Watch what falls.");
});

describe("the fall shows its cause", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    render(await Home());
  });
  afterEach(() => vi.useRealTimers());

  test("nothing is dimmed before the retraction", () => {
    expect(lit()).toHaveLength(blocks().length);
    expect(links()).toBe(0);
  });

  test("only the blocks the retraction changes stay lit", () => {
    press("Apply the retraction");
    expect(lit()).toEqual(CHAIN);
    finish();
    expect(lit()).toEqual(CHAIN);
  });

  test("lines join cause to effect as each step lands", () => {
    press("Apply the retraction");
    expect(links()).toBe(0);
    finish();
    expect(links()).toBe(6);
  });

  test("the reader can bring the whole tower back, and a replay focuses again", () => {
    press("Apply the retraction");
    finish();
    press("Show the whole tower");
    expect(lit()).toHaveLength(blocks().length);
    expect(links()).toBe(0);
    press("Rewind");
    press("Apply the retraction");
    expect(lit()).toEqual(CHAIN);
  });

  test("opening a block ends the focus", () => {
    press("Apply the retraction");
    finish();
    fireEvent.click(screen.getAllByRole("button", { name: /^Sung 2021/ })[0]);
    expect(links()).toBe(0);
  });
});

describe("a shorter header", () => {
  test("History and Settings are tabs in the bar on wide screens, with More only where five tabs would not fit", () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Topple Live", "Evidence", "History", "Settings", "Check a paper"]);
    for (const [name, href] of [["History", "/history"], ["Settings", "/settings"]]) {
      const tab = within(nav).getByRole("link", { name });
      expect(tab).toHaveAttribute("href", href);
      expect(tab).toHaveClass("hidden", "lg:inline-flex");
    }
    expect(screen.getByRole("button", { name: "More" }).parentElement).toHaveClass("max-sm:hidden", "lg:hidden");
  });

  test("the wordmark leads home, now that there is no Demo link", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Topple" })).toHaveAttribute("href", "/");
  });
});

test("the Live page offers no pitch deck while its link is unset", () => {
  render(<LivePage />);
  expect(screen.queryByRole("link", { name: /pitch deck/i })).toBeNull();
});
