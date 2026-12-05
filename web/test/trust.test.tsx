import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import HeroNumbers from "../components/HeroNumbers";
import TrustPage, { TrustView } from "../app/trust/page";
import { loadEvalSummary, parseEvalSummary } from "../lib/evalSummary";

const valid = {
  date: "2026-12-02",
  measures: [
    { id: "retraction_recall", label: "Retractions caught", numerator: 197, denominator: 197, how: "From Crossref records." },
    { id: "clean_flagged", label: "Clean wrongly flagged", numerator: 0, denominator: 228, strict: { numerator: 1, denominator: 228 }, how: "Matched controls." },
  ],
  limits: ["Only Crossref records."],
};

test("a valid summary parses; anything wrong is ignored", () => {
  expect(parseEvalSummary(valid)?.measures).toHaveLength(2);
  expect(parseEvalSummary(null)).toBeNull();
  expect(parseEvalSummary({ ...valid, date: "yesterday" })).toBeNull();
  expect(parseEvalSummary({ ...valid, measures: [] })).toBeNull();
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[0], numerator: 198 }] })).toBeNull(); // above its denominator
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[0], denominator: 0 }] })).toBeNull();
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[0], how: "" }] })).toBeNull();
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[1], strict: { numerator: 5, denominator: 2 } }] })).toBeNull();
  expect(parseEvalSummary({ ...valid, limits: [1] })).toBeNull();
});

test("a missing or corrupt file is null, not a crash", () => {
  const dir = mkdtempSync(join(tmpdir(), "topple-eval-"));
  expect(loadEvalSummary(join(dir, "nope.json"))).toBeNull();
  writeFileSync(join(dir, "bad.json"), "{not json");
  expect(loadEvalSummary(join(dir, "bad.json"))).toBeNull();
  writeFileSync(join(dir, "ok.json"), JSON.stringify(valid));
  expect(loadEvalSummary(join(dir, "ok.json"))?.date).toBe("2026-12-02");
});

test("no summary: no tiles at all", () => {
  const { container } = render(<HeroNumbers summary={null} />);
  expect(container).toBeEmptyDOMElement();
});

test("tiles show only the measures present, with their figures and the date", () => {
  render(<HeroNumbers summary={parseEvalSummary(valid)} />);
  expect(screen.getByText("Retractions caught")).toBeInTheDocument();
  expect(screen.getByText("Clean wrongly flagged")).toBeInTheDocument();
  expect(screen.queryByText(/Made-up/)).toBeNull(); // not in the file, so no tile
  expect(screen.getByText(/Measured 2026-12-02/)).toBeInTheDocument();
});

test("the shipped summary is valid and its limits are stated", () => {
  const s = loadEvalSummary();
  expect(s).not.toBeNull();
  expect(s!.limits.join(" ")).toMatch(/Crossref/);
});

test("trust page: reads well with the shipped numbers, and says what is not measured", () => {
  render(<TrustPage />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/trust/i);
  expect(screen.getByText(/never changes? a score|never changes a score/i)).toBeInTheDocument();
  expect(screen.getByText("Retractions caught")).toBeInTheDocument();
  expect(screen.getByText(/not measured yet/)).toBeInTheDocument();
});

test("trust page without a summary shows no results table and no numbers", () => {
  render(<TrustView summary={null} />);
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByText(/Measured results/)).toBeNull();
  expect(screen.getByText(/What Claude does, and never does/)).toBeInTheDocument();
});

test("a measure may name its group; a blank or non-text group rejects the file", () => {
  const grouped = { ...valid, measures: [{ ...valid.measures[0], group: "Citation checks" }] };
  expect(parseEvalSummary(grouped)?.measures[0].group).toBe("Citation checks");
  expect(parseEvalSummary(valid)?.measures[0].group).toBeUndefined();
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[0], group: " " }] })).toBeNull();
  expect(parseEvalSummary({ ...valid, measures: [{ ...valid.measures[0], group: 3 }] })).toBeNull();
});

test("trust page: one table per group, under the group's name, in file order", () => {
  const [a, b] = valid.measures;
  const summary = parseEvalSummary({ ...valid, measures: [{ ...a, group: "First set" }, { ...b, group: "Second set" }] });
  render(<TrustView summary={summary} />);
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["First set", "Second set"]);
  expect(screen.getAllByRole("table")).toHaveLength(2);
  expect(screen.queryByText(/reference and retraction checks only/)).toBeNull();
});

test("the shipped summary carries the reported figures, with the baseline and the cost of caution", () => {
  const measures = loadEvalSummary()!.measures;
  const figure = (id: string) => {
    const m = measures.find((x) => x.id === id);
    return m && `${m.numerator}/${m.denominator}`;
  };
  expect(["retraction_recall", "clean_flagged", "fabrication_caught", "real_not_found"].map(figure))
    .toEqual(["197/197", "0/228", "10/10", "0/425"]);
  const claim = ["two_way", "baseline", "false_supported", "supported_flagged", "exact"];
  expect(claim.map((k) => figure(`scifact_${k}`))).toEqual(["286/339", "201/339", "2/201", "51/138", "246/339"]);
  expect(claim.map((k) => figure(`own_${k}`))).toEqual(["36/43", "26/43", "1/26", "6/17", "27/43"]);
  const limits = loadEvalSummary()!.limits.join(" ");
  expect(limits).toMatch(/abstract/);
  expect(limits).toMatch(/training/);
  expect(limits).not.toMatch(/Claim grading[^.]*not measured/);
});
