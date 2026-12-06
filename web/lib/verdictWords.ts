import type { Verdict } from "@topple/core";

export const VERDICT_WORDS: Record<Verdict, string> = {
  supported: "Supported",
  partly: "Partly supported",
  contradicted: "Contradicted",
  cant_verify: "Can't verify",
};
