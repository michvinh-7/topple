import { readFileSync } from "node:fs";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import LivePage from "../app/live/page";
import Reveal from "../components/Reveal";

const plan = readFileSync("../docs/live-eval-plan.md", "utf8");
const css = readFileSync("app/globals.css", "utf8");

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("what has been measured about Topple Live", () => {
  const section = () => screen.getByRole("region", { name: "How well it does so far" });

  test("shows counts that match the written record", () => {
    render(<LivePage />);
    for (const count of ["21 of 30", "1 of 17", "0 of 13"]) {
      expect(section()).toHaveTextContent(count);
      expect(plan).toContain(count.replace(" of ", "/"));
    }
    expect(section()).toHaveTextContent("6.2 s");
    expect(plan).toContain("p50 6.2 s, p95 9.7 s");
    expect(section()).toHaveTextContent("9.7 s");
  });

  test("states the limits beside them, with no percentages", () => {
    render(<LivePage />);
    expect(section()).toHaveTextContent(/small set/i);
    expect(section()).toHaveTextContent(/may overlap/i);
    expect(section()).toHaveTextContent(/no citation.*not been scored/i);
    expect(section()).toHaveTextContent(/5 Dec 2026/);
    expect(section().textContent).not.toMatch(/%/);
  });
});

describe("motion on the page", () => {
  test("the three steps stay a list, each with a small picture that screen readers skip", () => {
    render(<LivePage />);
    const how = screen.getByRole("region", { name: "How it works" });
    const items = within(how).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    for (const li of items) expect(li.querySelector("[data-step-art][aria-hidden='true']")).not.toBeNull();
  });

  const observe = (top: number) => {
    let seen: (e: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: typeof seen) { seen = cb; }
      observe() {}
      disconnect() {}
    });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
    return () => act(() => seen([{ isIntersecting: true }]));
  };

  test("what is below the screen waits, then comes in when reached", () => {
    const reach = observe(5000);
    render(<Reveal><p>later</p></Reveal>);
    const box = screen.getByText("later").parentElement!;
    expect(box).toHaveAttribute("data-reveal", "waiting");
    reach();
    expect(box).toHaveAttribute("data-reveal", "shown");
  });

  test("what is already on screen is never hidden", () => {
    observe(100);
    render(<Reveal><p>here</p></Reveal>);
    expect(screen.getByText("here").parentElement).not.toHaveAttribute("data-reveal");
  });

  test("nothing is hidden for readers who ask for less motion", () => {
    const motion = css.slice(css.indexOf("/* Motion:"));
    expect(motion).toContain('[data-reveal="waiting"] > *');
    expect(css.slice(0, css.indexOf("/* Motion:"))).not.toContain("data-reveal");
  });
});

describe("the grading step alone, on a public test set", () => {
  const rows = () => within(screen.getByRole("table", { name: "Grading step on SciFact" })).getAllByRole("row").slice(1)
    .map((r) => [...r.querySelectorAll("th, td")].map((c) => c.textContent));

  test("matches the committed result files, including the weaker figure", () => {
    render(<LivePage />);
    const from = (file: string) => {
      const md = readFileSync(`../eval/${file}`, "utf8");
      const of = (label: string) => md.match(new RegExp(`${label}: (\\d+)/(\\d+)`))!.slice(1, 3).join(" of ");
      return [of("Edge accuracy"), of("False-Supported rate"), of("Labelled supported, but flagged anyway")];
    };
    expect(rows()).toEqual([
      ["Dev", ...from("results-scifact.md")],
      ["Train", ...from("results-scifact-train.md")],
    ]);
  });

  test("is kept apart from the whole-check numbers and says what it leaves out", () => {
    render(<LivePage />);
    const section = screen.getByRole("region", { name: "How well it does so far" });
    expect(section).toHaveTextContent(/handed the right abstract.*does not test finding a source/i);
    expect(section).toHaveTextContent(/may have seen/i);
    expect(section).toHaveTextContent(/one rule about percentages/i);
    expect(within(section).getByRole("link", { name: "SciFact" })).toHaveAttribute("href", "https://github.com/allenai/scifact");
  });
});
