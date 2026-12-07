import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Home from "../app/page";
import PaperView from "../components/PaperView";
import { demo } from "./fixtures";


describe("getting the home example back after changing it", () => {
  test("a pull offers a reset that brings back the sentence and the replay button", async () => {
    render(await Home());
    expect(screen.queryByRole("button", { name: "Reset tower" })).toBeNull();
    const before = screen.getByText(/^Before the retraction/).textContent!;
    fireEvent.doubleClick(screen.getAllByRole("button", { name: /^Poore 2020/ })[0]);
    expect(screen.queryByRole("button", { name: "Apply the retraction" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reset tower" }));
    expect(screen.getByText(before)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply the retraction" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset tower" })).toBeNull();
  });

  test("a paper's own page keeps its undo and gets no reset", () => {
    render(<PaperView graph={demo} />);
    fireEvent.doubleClick(document.querySelector("svg g[data-id='ref2']")!);
    expect(screen.queryByRole("button", { name: "Reset tower" })).toBeNull();
  });
});
