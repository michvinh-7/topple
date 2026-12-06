// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { resultsText } from "../src/copy";
import { renderState } from "../src/render";
import { RESPONSE, namedClaim, uncitedClaim } from "./fixtures";

const NOW = new Date("2026-12-06T12:00:00Z");

describe("the results as text to paste", () => {
  const text = resultsText(RESPONSE, NOW);

  it("opens with the date and the count", () => {
    expect(text.split("\n")[0]).toBe("Topple Live check, 6 Dec 2026");
    expect(text).toContain("2 claims: 1 supported, 1 shaky.");
  });

  it("gives each claim its verdict, score and text", () => {
    expect(text).toContain("1. Supported (100%): AI tutoring improves exam scores in adults (Smith 2020).");
    expect(text).toContain("2. Shaky (50%): Studies show the treatment improved outcomes.");
  });

  it("lists each source with where it came from, what it says, the quote and a link", () => {
    expect(text).toContain("- Smith 2020 (cited in your text): Supports the claim.");
    expect(text).toContain("“Tutoring raised exam scores.”");
    expect(text).toContain("https://doi.org/10.1000/a");
    expect(text).toContain("(found by Topple)");
  });

  it("says what the check can't tell you", () => {
    expect(text).toMatch(/shows what the evidence supports, not whether a claim is true/);
    expect(text).toMatch(/abstracts/);
  });

  it("carries the figure warning when there is one", () => {
    const c = namedClaim({ numbers: { status: "unconfirmed", figures: [{ text: "45%", found_in: [] }] } });
    expect(resultsText({ claims: [c] }, NOW)).toContain("“45%” isn't in any abstract that backs this claim");
  });

  it("says so when nothing checkable was found", () => {
    expect(resultsText({ claims: [] }, NOW)).toContain("No checkable claims found in this text.");
  });

  it("never prints a link that isn't a DOI", () => {
    const c = namedClaim();
    c.graph.nodes[0].doi = "javascript:alert(1)";
    expect(resultsText({ claims: [c] }, NOW)).not.toContain("javascript:");
  });
});

describe("the Copy results button", () => {
  const root = () => document.createElement("main");

  it("is on a finished check and hands the check to the caller", () => {
    const r = root();
    const onCopy = vi.fn();
    renderState(r, { status: "done", text: "x", tabId: 1, runId: 1, result: RESPONSE }, { onCopy });
    const b = r.querySelector<HTMLButtonElement>("button.copy-results")!;
    expect(b.textContent).toBe("Copy results");
    b.click();
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("is absent when there is nothing to copy, while checking, or with no handler", () => {
    const r = root();
    renderState(r, { status: "done", text: "x", tabId: 1, runId: 1, result: { claims: [] } }, { onCopy: vi.fn() });
    expect(r.querySelector(".copy-results")).toBeNull();
    renderState(r, { status: "checking", text: "x", tabId: 1, runId: 1, startedAt: 1 }, { onCopy: vi.fn() });
    expect(r.querySelector(".copy-results")).toBeNull();
    renderState(r, { status: "done", text: "x", tabId: 1, runId: 1, result: RESPONSE });
    expect(r.querySelector(".copy-results")).toBeNull();
  });
});

describe("a source that is missing or retracted", () => {
  it("says so in the pasted text, instead of 'doesn't settle it'", () => {
    const c = namedClaim({ verdict: "unsupported", state: "fallen", score: 0 });
    c.graph.nodes[0].status = "not_found";
    c.graph.edges[0].verdict = "cant_verify";
    const text = resultsText({ claims: [c] }, NOW);
    expect(text).toContain("- Smith 2020 (cited in your text): Not found in any registry");
    expect(text).not.toContain("Doesn't settle it");
  });

  it("keeps the verdict when a source was corrected but still read", () => {
    const c = namedClaim();
    c.graph.nodes[0].status = "corrected";
    expect(resultsText({ claims: [c] }, NOW)).toContain("Corrected after publication. Supports the claim.");
  });
});
