import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import PaperView from "../components/PaperView";
import type { Graph } from "@topple/core";
import demoJson from "../public/papers/demo.json";

const demo = demoJson as Graph;

const source = () => screen.getAllByRole("button", { name: /^Sung 2021/ })[0];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const evidence = () => screen.queryByRole("dialog");

describe("click and double-click on a block", () => {
  test("a double-click pulls it and never opens the evidence", async () => {
    const user = userEvent.setup();
    render(<PaperView graph={demo} />);
    await user.click(source());
    expect(evidence()).toBeNull(); // not before we know it wasn't the first half of a double-click
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Close" }));

    const before = source().getAttribute("aria-label");
    await user.dblClick(source());
    await pause(450);
    expect(evidence()).toBeNull();
    expect(source().getAttribute("aria-label")).not.toBe(before); // pulled
  });

  test("a slow double-click, after the evidence opened, closes it again and pulls", async () => {
    const user = userEvent.setup();
    render(<PaperView graph={demo} />);
    await user.click(source());
    await screen.findByRole("dialog");
    const before = source().getAttribute("aria-label");
    await user.dblClick(source());
    await pause(450);
    expect(evidence()).toBeNull();
    expect(source().getAttribute("aria-label")).not.toBe(before); // pulled
  });

  test("a single click still opens the evidence, and a key press opens it at once", async () => {
    const user = userEvent.setup();
    render(<PaperView graph={demo} />);
    await user.click(source());
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    source().focus();
    await user.keyboard("{Enter}");
    expect(evidence()).not.toBeNull();
  });
});
