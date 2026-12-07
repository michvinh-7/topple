import type { GraphNode, Override } from "@topple/core";
import { displayName } from "../lib/names";

const NAME_MAX = 45;

/** A block as the reader knows it, cut at a word; the id only when the block isn't in the list. */
function named(id: string, nodes: GraphNode[]): string {
  const name = displayName(nodes.find((n) => n.id === id), id);
  return name.length <= NAME_MAX ? name : `${name.slice(0, NAME_MAX).replace(/\s+\S*$/, "")}…`;
}

export function describeOverride(o: Override, nodes: GraphNode[] = []): string {
  const target = o.node ? named(o.node, nodes) : o.edge ? `${named(o.edge[0], nodes)}→${named(o.edge[1], nodes)}` : "?";
  const value = o.value ?? o.role ?? o.verdict;
  const who = o.by === "claude" ? "Claude" : "user";
  return `${o.op} ${target}${value == null ? "" : ` → ${value}`} by ${who}: ${o.reason ? o.reason : "—"}`;
}

export default function OverrideLog({ overrides, nodes }: { overrides: Override[]; nodes?: GraphNode[] }) {
  if (overrides.length === 0) return <p className="m-0 text-muted">No changes yet</p>;
  return (
    <ul className="override-log m-0 flex list-none flex-col gap-1.5 p-0 font-mono text-[13px]">
      {overrides.map((o, i) => (
        <li key={i} className="rounded-md border border-solid border-line bg-panel px-3 py-2 [overflow-wrap:anywhere]">{describeOverride(o, nodes)}</li>
      ))}
    </ul>
  );
}
