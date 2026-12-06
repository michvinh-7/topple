import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import type { Graph } from "@topple/core";
import Home from "../app/page";
import PaperView from "../components/PaperView";
import SiteHeader from "../components/SiteHeader";
import demoJson from "../public/papers/demo.json";

const demo = demoJson as Graph;

describe("the home page's first screen", () => {
  test("has one Check button, in the hero, and none in the header", async () => {
    render(await Home());
    const checks = screen.getAllByRole("link", { name: /^Check (a|your) paper$/ });
    expect(checks).toHaveLength(1);
    expect(checks[0]).toHaveAttribute("href", "#check");
    expect(within(screen.getByRole("banner")).queryByRole("link", { name: /^Check/ })).toBeNull();
  });

  test("folds the colour key and the tally into How to read this tower", async () => {
    render(await Home());
    const fold = screen.getByText("How to read this tower").closest("details")!;
    expect(fold).not.toHaveAttribute("open");
    expect(within(fold).getByRole("list", { name: "Legend states" })).toBeInTheDocument();
    expect(within(fold).getByRole("region", { name: "What this check found" })).toBeInTheDocument();
    // one fold, not a second below the tower
    expect(screen.getAllByText("How to read this tower")).toHaveLength(1);
  });

  test("keeps Ask Claude behind a button and the override log out until there is a change", async () => {
    render(await Home());
    const open = screen.getByRole("button", { name: "Ask Claude to adjust" });
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "Override log" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo last change" })).toBeNull();
    await userEvent.click(open);
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("textbox", { name: /Instruction/ })).toBeVisible();
  });

  test("the measured-results table shows counts and no percentages", async () => {
    render(await Home());
    const table = screen.getByRole("table");
    expect(within(table).getByText("197 of 197")).toBeInTheDocument();
    expect(within(table).getByText("0 of 228")).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/%/);
  });
});

describe("a paper's own page keeps everything open", () => {
  test("PaperView without compact shows the log, Undo and the Ask Claude bar", () => {
    render(<PaperView graph={demo} />);
    expect(screen.getByRole("region", { name: "Override log" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo last change" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ask Claude" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ask Claude to adjust" })).toBeNull();
  });
});

describe("the header", () => {
  test("shows Check a paper by default, so other pages keep their main action", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Check a paper" })).toHaveAttribute("href", "/#check");
  });

  test("a phone reaches every page through the Menu, and Escape closes it", async () => {
    render(<SiteHeader showCheck={false} />);
    const menu = screen.getByRole("button", { name: "Menu" });
    expect(document.getElementById("phone-menu")).toBeNull();
    await userEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    const list = document.getElementById("phone-menu")!;
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual([
      "Demo", "How it works", "Topple Live", "Trust", "History", "Settings",
    ]);
    await userEvent.keyboard("{Escape}");
    expect(document.getElementById("phone-menu")).toBeNull();
    expect(menu).toHaveFocus();
  });

  test("the Menu also lists Check a paper when the header button is on", async () => {
    render(<SiteHeader />);
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(within(document.getElementById("phone-menu")!).getAllByRole("link")[0]).toHaveTextContent("Check a paper");
  });

  test("choosing a menu link closes it", async () => {
    render(<SiteHeader showCheck={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    await userEvent.click(within(document.getElementById("phone-menu")!).getByRole("link", { name: "Trust" }));
    expect(document.getElementById("phone-menu")).toBeNull();
  });
});
