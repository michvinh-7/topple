"use client";

import { Button } from "./ui/button";
import { Dropdown, DropdownItem, DropdownLabel, DropdownSeparator } from "./ui/dropdown";
import type { Edge, GraphNode, Override, Verdict } from "@topple/core";

const VERDICTS: [Verdict, string][] = [
  ["supported", "Supported"],
  ["partly", "Partly"],
  ["contradicted", "Contradicted"],
  ["cant_verify", "Can't verify"],
];

export interface EdgeOverridesProps {
  edge: Edge;
  source: GraphNode | undefined;
  onApply(ops: Override[]): void;
}

/** Override options for one incoming edge row in the card, behind one button so the evidence stays in view. */
export default function EdgeOverrides({ edge, source, onApply }: EdgeOverridesProps) {
  const pair: [string, string] = [edge.from, edge.to];
  return (
    <div className="edge-overrides">
      <Dropdown
        trigger={
          <Button>
            Edit link <span aria-hidden="true">▾</span>
          </Button>
        }
      >
        {/* A source nobody matched has no score, so a verdict on it would change nothing. */}
        {source?.layer === "citation" && source.status !== "unresolved" && (
          <>
            <DropdownLabel>Change verdict to</DropdownLabel>
            {VERDICTS.map(([verdict, label]) => (
              <DropdownItem key={verdict} onSelect={() => onApply([{ op: "set_verdict", by: "user", edge: pair, verdict }])}>
                {label}
              </DropdownItem>
            ))}
            <DropdownSeparator />
          </>
        )}
        <DropdownItem onSelect={() => onApply([{ op: "set_role", by: "user", edge: pair, role: edge.role === "central" ? "context" : "central" }])}>
          {edge.role === "central" ? "Make context" : "Make central"}
        </DropdownItem>
        <DropdownItem className="text-danger" onSelect={() => onApply([{ op: "delete_edge", by: "user", edge: pair }])}>
          Delete link
        </DropdownItem>
      </Dropdown>
    </div>
  );
}
