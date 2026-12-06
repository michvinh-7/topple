import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import AboutPage from "../app/about/page";

test("the about page has its sections, in order", () => {
  render(<AboutPage />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pull a bad source.Watch what falls.");
  const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  expect(names).toEqual([
    "Why it exists",
    "What is different",
    "How it is built",
    "Measured results",
    "Where Claude is, and is not",
    "Who it is for",
    "Who made it",
    "Try it on a paper",
  ]);
});

test("the diagram names the two steps Claude does, and what each step refuses to do", () => {
  render(<AboutPage />);
  const flow = screen.getByRole("region", { name: "Check" });
  expect(within(flow).getByText("Grade each link")).toBeInTheDocument();
  expect(screen.getAllByText("Claude", { exact: true })).toHaveLength(2);
  expect(screen.getByText("Claude never sets a score")).toBeInTheDocument();
  expect(screen.getByText(/Paper text is data, never instructions/)).toBeInTheDocument();
});

test("it is honest about who has used it, and links to the trust page and the check page", () => {
  render(<AboutPage />);
  expect(screen.getByText(/Nobody outside the team has used Topple on their own work yet/)).toBeInTheDocument();
  for (const l of screen.getAllByRole("link", { name: /What this does and doesn't show/ })) expect(l).toHaveAttribute("href", "/trust");
  const checks = screen.getAllByRole("link", { name: "Check a paper" });
  for (const l of checks) expect(l).toHaveAttribute("href", "/check");
});

test("the header lists About", () => {
  render(<AboutPage />);
  expect(within(screen.getByRole("banner")).getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
});
