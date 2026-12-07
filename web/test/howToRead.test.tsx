import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Home from "../app/page";
import HowToRead from "../components/HowToRead";

const fold = () => screen.getByText("How to read this tower").closest("details")!;

describe("how to read this tower, at a glance", () => {
  test("the closed row looks like something to press, with the tower's colours on it", () => {
    render(<HowToRead />);
    const summary = fold().querySelector("summary")!;
    expect(summary.className).toMatch(/\bborder\b/);
    expect(summary.querySelectorAll("[data-colour-chip]")).toHaveLength(5);
  });

  test("is three short sections instead of paragraphs", () => {
    render(<HowToRead />);
    const names = within(fold()).getAllByRole("heading", { level: 3, hidden: true }).map((h) => h.textContent);
    expect(names).toEqual(["Top to bottom", "Colours", "Try it"]);
    const layers = within(fold()).getByRole("list", { name: "Tower rows", hidden: true });
    expect(within(layers).getAllByRole("listitem", { hidden: true }).map((li) => li.querySelector("strong")!.textContent)).toEqual(["Conclusions", "Claims", "Sources"]);
    for (const p of fold().querySelectorAll("p, li")) expect(p.textContent!.length).toBeLessThanOrEqual(110);
  });

  test("keeps the two rules that stop a misreading", () => {
    render(<HowToRead />);
    expect(fold()).toHaveTextContent("A claim is only as strong as its weakest main source");
    expect(fold()).toHaveTextContent("Purple and grey are not failures");
  });

  test("on the home page the colours are explained once, not as a legend and again in prose", async () => {
    render(await Home());
    expect(within(fold()).getAllByText("Wobbling")).toHaveLength(1);
    expect(within(fold()).getByRole("list", { name: "Legend states", hidden: true })).toBeInTheDocument();
    expect(within(fold()).getByRole("region", { name: "What this check found", hidden: true })).toBeInTheDocument();
  });
});
