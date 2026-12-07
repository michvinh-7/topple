// Kept free of run-time imports: the adjust API route needs this on the server, where React hooks can't go.
import type { Graph, Override } from "@topple/core";

export const LINK = "Source link added by reader (not verified): ";
/** Anchored to the end of the reason, so words inside a quoted passage (which ends in ”) can't pass for the link. */
const SAVED_LINK = /Source link added by reader \(not verified\): (https?:\/\/[^\s“”]+)$/;
const MAX_LINK = 500;

/** A web address the reader typed, tidied, or null if it isn't a normal http(s) one. It is only ever shown, never fetched. */
export function linkFrom(input: string): string | null {
  const text = input.trim();
  if (!/^https?:\/\//i.test(text) || /[\s“”]/.test(text)) return null;
  try {
    const { href } = new URL(text);
    return href.length <= MAX_LINK ? href : null;
  } catch {
    return null;
  }
}

/** The link saved with a source's latest colour choice. */
export function readerLink(graph: Graph, node: string): string | null {
  const pins = (graph.overrides ?? []).filter((o) => o.op === "pin" && o.node === node);
  const last = pins[pins.length - 1];
  const found = last?.by === "user" ? SAVED_LINK.exec(last.reason ?? "") : null;
  return found ? linkFrom(found[1]) : null;
}

/** The tower without the reader's links, for anything that goes to the AI model. */
export function withoutReaderLinks(graph: Graph): Graph {
  const strip = (o: Override): Override => (o.op === "pin" && o.reason && SAVED_LINK.test(o.reason) ? { ...o, reason: o.reason.replace(SAVED_LINK, "").trimEnd() } : o);
  return graph.overrides ? { ...graph, overrides: graph.overrides.map(strip) } : graph;
}
