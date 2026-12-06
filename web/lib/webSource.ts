import type { GraphNode } from "@topple/core";

/** A reference to a web page that no registry holds. Topple only looks sources up in research databases. */
export const isWebPage = (n: GraphNode | undefined) =>
  n?.layer === "citation" && n.status === "unresolved" && n.evidence?.extracted_kind === "web";

/** The first web address printed in the reference, or null. Only ever an http(s) address. */
export function webUrl(n: GraphNode): string | null {
  const printed = n.evidence?.reference;
  if (typeof printed !== "string") return null;
  let url = /(?:https?:\/\/|\bwww\.)[^\s<>"]+/i.exec(printed)?.[0];
  if (!url) return null;
  // Punctuation that closes the sentence or a bracket around the address is not part of it.
  const count = (c: string) => url!.split(c).length - 1;
  while (/[.,;:\]]$/.test(url) || (url.endsWith(")") && count(")") > count("("))) url = url.slice(0, -1);
  return /^www\./i.test(url) ? `https://${url}` : url;
}
