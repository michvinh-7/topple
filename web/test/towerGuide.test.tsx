import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import Home from "../app/page";
import TowerGuide from "../components/TowerGuide";

const tabs = () => screen.getAllByRole("tab", { hidden: true });
const panel = () => screen.getByRole("tabpanel");

describe("the guide to the tower", () => {
  test("offers four things to do and explains one at a time", () => {
    render(<TowerGuide />);
    expect(screen.getAllByRole("tab").map((t) => t.querySelector("strong")!.textContent)).toEqual(["Read it", "Pull it", "Challenge it", "Keep it"]);
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(within(panel()).getByText("Hover")).toBeInTheDocument();
    expect(within(panel()).queryByText("Check a passage")).toBeNull();
  });

  test("choosing a tile swaps the explanation", async () => {
    render(<TowerGuide />);
    await userEvent.click(screen.getByRole("tab", { name: /Challenge it/ }));
    expect(screen.getByRole("tab", { name: /Challenge it/ })).toHaveAttribute("aria-selected", "true");
    expect(within(panel()).getByText("Check a passage")).toBeInTheDocument();
  });

  test("arrow keys move between tiles", async () => {
    render(<TowerGuide />);
    screen.getByRole("tab", { name: /Read it/ }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Pull it/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /Keep it/ })).toHaveFocus();
  });

  test("still names everything the tower can do", () => {
    const { container } = render(<TowerGuide />);
    for (const name of ["Hover", "Click", "+ more", "Double-click", "Restore", "Check the full text", "Check a passage", "Edit link", "Change this block", "Ask Claude", "Undo", "Export"]) {
      expect(Array.from(container.querySelectorAll("dt")).map((d) => d.textContent)).toContain(name);
    }
  });

  test("points at the tower to try it", () => {
    render(<TowerGuide />);
    expect(within(panel()).getByRole("link", { name: "Try it on the tower" })).toHaveAttribute("href", "#demo");
  });
});

test("on the home page the guide starts closed under its heading", async () => {
  const { container } = render(await Home());
  const details = container.querySelector("section#how details") as HTMLDetailsElement;
  expect(details.open).toBe(false);
  expect(within(details.querySelector("summary") as HTMLElement).getByRole("heading", { name: "What you can do in the tower" })).toBeInTheDocument();
  expect(tabs()).toHaveLength(4);
});
