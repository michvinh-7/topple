import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { sinkingSources, type Graph } from "@topple/core";
import BlockCard from "../components/BlockCard";
import Tower from "../components/Tower";
import { initTower, useTower } from "../lib/towerState";
import demoJson from "../public/papers/demo.json";

const demo = demoJson as Graph;
const text = (id: string) => demo.nodes.find((n) => n.id === id)!.text!;

function renderCard(id: string) {
  const state = initTower(demo);
  const onClose = vi.fn();
  const onApply = vi.fn();
  render(
    <BlockCard state={state} id={id} sinking={sinkingSources(state.graph, state.results, id)}
      onPull={() => {}} onRestore={() => {}} onClose={onClose} onApply={onApply} />,
  );
  return { onClose, onApply };
}

function Harness({ selected = null }: { selected?: string | null }) {
  return <Tower state={useTower(demo)} selected={selected} onSelect={() => {}} onPull={() => {}} />;
}
const block = (id: string) => document.querySelector(`[data-id="${id}"]`)!;

afterEach(() => vi.unstubAllEnvs());

describe("a source's panel", () => {
  test("does not ask what sank a retracted source", () => {
    renderCard("cit_12");
    expect(screen.queryByRole("heading", { name: "What sank it" })).toBeNull();
    expect(screen.getByText("This source has been retracted.")).toBeInTheDocument();
  });
});

describe("hovering a block", () => {
  test("shows its whole text and how it stands, until the pointer leaves", () => {
    render(<Harness />);
    expect(screen.queryByTestId("block-tip")).toBeNull();
    fireEvent.mouseEnter(block("clm_29"));
    expect(screen.getByTestId("block-tip")).toHaveTextContent(text("clm_29"));
    expect(screen.getByTestId("block-tip")).toHaveTextContent("Wobbling");
    fireEvent.mouseLeave(block("clm_29"));
    expect(screen.queryByTestId("block-tip")).toBeNull();
  });

  test("calls a retracted source retracted", () => {
    render(<Harness />);
    fireEvent.mouseEnter(block("cit_12"));
    expect(screen.getByTestId("block-tip")).toHaveTextContent("Retracted");
  });

  test("works from the keyboard and Escape puts it away", () => {
    render(<Harness />);
    fireEvent.focus(block("con_1"));
    expect(screen.getByTestId("block-tip")).toHaveTextContent(text("con_1"));
    fireEvent.keyDown(block("con_1"), { key: "Escape" });
    expect(screen.queryByTestId("block-tip")).toBeNull();
  });

  test("stays out of the way of the block whose panel is open", () => {
    render(<Harness selected="clm_29" />);
    fireEvent.mouseEnter(block("clm_29"));
    expect(screen.queryByTestId("block-tip")).toBeNull();
  });
});

describe("a link's actions", () => {
  test("sit behind one button, after Check a passage and Argue this", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    renderCard("clm_29");
    const row = document.querySelector('[data-edge="cit_41->clm_29"]') as HTMLElement;
    expect(within(row).getAllByRole("button").map((b) => b.textContent!.replace("▾", "").trim())).toEqual(["Check a passage", "Argue this", "Edit link"]);
    await userEvent.click(within(row).getByRole("button", { name: "Edit link" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(
      ["Supported", "Partly", "Contradicted", "Can't verify", "Make central", "Delete link"],
    );
  });

  test("Escape closes the menu and leaves the panel open", async () => {
    const { onClose, onApply } = renderCard("clm_29");
    const row = document.querySelector('[data-edge="cit_41->clm_29"]') as HTMLElement;
    await userEvent.click(within(row).getByRole("button", { name: "Edit link" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });
});
