/** Where `a` sits relative to `b` in the document. */
export const compareDocumentPosition = (a: Element, b: Element): "before" | "after" =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? "before" : "after";
