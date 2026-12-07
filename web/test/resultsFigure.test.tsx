import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "../app/page";
import ResultsFigure from "../components/ResultsFigure";
import { loadEvalSummary, parseEvalSummary } from "../lib/evalSummary";

const shipped = loadEvalSummary()!;
const figure = (id: string) => shipped.measures.find((m) => m.id === id)!;
const squares = (name: RegExp) => within(screen.getByRole("img", { name })).getAllByTestId("square");
const marked = (name: RegExp) => squares(name).filter((s) => s.dataset.marked === "true");

test("one square per claim, with the counts the results file holds", () => {
  render(<ResultsFigure summary={shipped} />);
  const passed = figure("scifact_false_supported");
  const flagged = figure("scifact_supported_flagged");
  expect(squares(/passed/i)).toHaveLength(passed.denominator);
  expect(marked(/passed/i)).toHaveLength(passed.numerator);
  expect(squares(/flagged/i)).toHaveLength(flagged.denominator);
  expect(marked(/flagged/i)).toHaveLength(flagged.numerator);
  expect(screen.getByText("2 of 201")).toBeInTheDocument();
  expect(screen.getByText("51 of 138")).toBeInTheDocument();
});

test("says what it was compared with, and what was tested", () => {
  const { container } = render(<ResultsFigure summary={shipped} />);
  expect(container.textContent).toContain("286 of 339");
  expect(container.textContent).toContain("would score 201 of 339");
  expect(container.textContent).toMatch(/SciFact dev set.*abstracts only/);
});

test("retractions are one line that says what they were checked against", () => {
  const { container } = render(<ResultsFigure summary={shipped} />);
  expect(container.textContent).toContain("597 of 597 recorded retractions caught, 0 of 625 clean papers flagged.");
  expect(container.textContent).toContain("Crossref's own records, which Topple reads");
});

test("nothing is shown without the measured figures", () => {
  expect(render(<ResultsFigure summary={null} />).container).toBeEmptyDOMElement();
  const other = parseEvalSummary({ date: "2026-12-06", measures: [{ id: "x", label: "X", numerator: 1, denominator: 2, how: "h" }] });
  expect(render(<ResultsFigure summary={other} />).container).toBeEmptyDOMElement();
});

test("the home page shows the figure, with no percentages", async () => {
  const { container } = render(await Home());
  const section = screen.getByRole("region", { name: "It rarely passes a bad citation." });
  expect(section.textContent).not.toMatch(/%/);
  expect(container.querySelectorAll('[data-testid="square"]')).toHaveLength(339);
});
