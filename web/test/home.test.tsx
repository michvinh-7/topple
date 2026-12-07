import { afterEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import Home from "../app/page";

const original = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = original;
});

test("the home page no longer carries the upload form; it links to the check page", async () => {
  render(await Home());
  expect(screen.queryByLabelText(/DOI/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Build tower" })).toBeNull();
});

test("footer states what scores test", async () => {
  render(await Home());
  expect(
    screen.getByText("Scores test the paper's sources, not its own experiments."),
  ).toBeInTheDocument();
});

test("home shows the two-part headline, the tally caption and the main legend states", async () => {
  render(await Home());
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Read the paper.Check the foundation.");
  expect(screen.getByText(/^60 sources/)).toBeInTheDocument();
  for (const s of ["Holds", "Wobbling", "Fallen, retracted or not found", "Couldn't verify", "Not checked or not scored", "The paper's own data"]) {
    expect(screen.getByText(s)).toBeInTheDocument();
  }
  expect(screen.getByText(/Hover to see what holds a block/)).toBeInTheDocument();
});

test("the demo is the first section, and the closing band links to the check page", async () => {
  const { container } = render(await Home());
  expect(screen.getByRole("button", { name: "Retraction topples it" })).toHaveAttribute("aria-pressed", "true");
  expect(container.querySelector("section#demo")).not.toBeNull();
  for (const l of screen.getAllByRole("link", { name: "Check a paper" })) expect(l).toHaveAttribute("href", "/check");
  expect(screen.queryByText(/Paper with a/)).toBeNull();
});

test("Watch the demo is absent while no demo video URL is set", async () => {
  render(await Home());
  expect(screen.queryByText(/Watch the demo/)).toBeNull();
  expect(screen.getByRole("link", { name: "Check your paper" })).toHaveAttribute("href", "/check");
});
