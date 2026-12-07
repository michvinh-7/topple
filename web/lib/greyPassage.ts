import type { Override, Verdict } from "@topple/core";
import { passageOverride, type PassageResult } from "./passage";
import { LINK } from "./readerLink";

export { linkFrom, readerLink, withoutReaderLinks } from "./readerLink";

/** What a reader can do with a grey source after a passage was graded: set a colour, or take it out. */
export type GreyAction = "green" | "yellow" | "remove";

/** Scores that land in the tower's bands (green from 0.75, yellow from 0.4). Yellow is 0.7, so a "partly" verdict on top still wobbles rather than falls. */
export const GREY_PIN: Record<"green" | "yellow", number> = { green: 1, yellow: 0.7 };

/** The warning on the green button. A pasted passage says nothing about whether the source exists or was retracted. */
export const GREEN_WARNING = "Topple can't confirm this source exists or wasn't retracted.";

/** The suggested action for a verdict. The reader may choose any of the three. */
export function suggestion(verdict: Verdict): GreyAction {
  if (verdict === "supported") return "green";
  if (verdict === "partly") return "yellow";
  return "remove";
}

const OPEN = "From a passage you pasted: “";
/** The pin that sets a grey source's colour. The reader chose it, so it is theirs, with the passage's quote as the reason. */
export function greyPin(node: string, action: "green" | "yellow", quote: string | null, verdict: Verdict, link: string | null = null): Override {
  const from = quote ? `${OPEN}${quote}”` : `From a passage you pasted. Topple graded it: ${verdict.replace("_", " ")}.`;
  const reason = link ? `${from} ${LINK}${link}` : from;
  return { op: "pin", by: "user", node, value: GREY_PIN[action], reason };
}

/**
 * What choosing a colour changes. The grey source gets its colour (a pin), and the link it was graded against takes
 * Topple's verdict with the quote, exactly as a passage check does for a source that was found. Without that verdict
 * the link stays "can't verify", which a healthy source never counts, so a green pin alone would not move the claim.
 */
export function greyOps(source: string, claim: string, action: "green" | "yellow", result: PassageResult, link: string | null = null): Override[] {
  const verdictOp = result.verdict !== "cant_verify" && result.quote ? [passageOverride([source, claim], result.verdict, result.quote)] : [];
  return [...verdictOp, greyPin(source, action, result.quote, result.verdict, link)];
}
