import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { GraphNode, Override } from "@topple/core";
import OverrideLog from "../components/OverrideLog";

const lines = () => screen.getAllByRole("listitem").map((li) => li.textContent ?? "");

const pinOp: Override = { op: "pin", by: "user", node: "ref3", value: 1, reason: "notice is for another paper" };
const claudeRoleOp: Override = { op: "set_role", by: "claude", edge: ["ref3", "claimB"], role: "context", reason: "only background" };

describe("OverrideLog", () => {
  test("log lists ops in order", () => {
    render(<OverrideLog overrides={[pinOp, claudeRoleOp]} />);
    const got = lines();
    expect(got).toHaveLength(2);
    expect(got[0]).toMatch(/^pin ref3 → 1 by user: notice is for another paper$/);
    expect(got[1]).toMatch(/^set_role ref3→claimB → context by Claude: only background$/);
  });

  test("empty log says so", () => {
    render(<OverrideLog overrides={[]} />);
    expect(screen.getByText("No changes yet")).toBeInTheDocument();
  });

  test("value segment is omitted when there is none, and a missing reason is a dash", () => {
    render(
      <OverrideLog
        overrides={[
          { op: "delete_edge", by: "user", edge: ["a", "b"] },
          { op: "exclude", by: "user", node: "c" },
          { op: "pin", by: "user", node: "d", value: 0, reason: "zero" },
        ]}
      />,
    );
    expect(lines()).toEqual(["delete_edge a→b by user: —", "exclude c by user: —", "pin d → 0 by user: zero"]);
  });

  test("a reason is shown literally", () => {
    const reason = "<img src=x onerror=alert(1)>";
    render(<OverrideLog overrides={[{ op: "exclude", by: "user", node: "c", reason }]} />);
    expect(screen.getByText(new RegExp(reason.replace(/[()]/g, "\\$&")))).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });
});

describe("OverrideLog with the tower's blocks", () => {
  const long = "Microbiome dysbiosis contributes to cancer susceptibility and progression through complex mechanisms";
  const nodes = [
    { id: "cit_12", layer: "citation", label: "Poore 2020" },
    { id: "clm_6", layer: "claim", text: long },
  ] as GraphNode[];

  test("names the block instead of its internal id", () => {
    render(<OverrideLog nodes={nodes} overrides={[{ op: "exclude", by: "claude", node: "cit_12", reason: "retracted" }]} />);
    expect(lines()).toEqual(["exclude Poore 2020 by Claude: retracted"]);
  });

  test("names both ends of a link and shortens a long sentence", () => {
    render(<OverrideLog nodes={nodes} overrides={[{ op: "delete_edge", by: "user", edge: ["cit_12", "clm_6"] }]} />);
    expect(lines()).toEqual(["delete_edge Poore 2020→Microbiome dysbiosis contributes to cancer… by user: —"]);
  });
});
