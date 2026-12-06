import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { computeStability, type Graph } from "@topple/core";
import CopyLink from "../components/CopyLink";
import ExportMenu from "../components/ExportMenu";
import HowToRead from "../components/HowToRead";
import TallyPanel from "../components/TallyPanel";
import UploadForm from "../components/UploadForm";
import PaperView from "../components/PaperView";
import { buildReport, reportMarkdown } from "../lib/report";
import { tally } from "../lib/tally";
import { demo } from "./fixtures";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const listOnly = (): Graph => ({
  paper: { id: "p", title: "Reference list" },
  integrity: { status: "clean" },
  nodes: [
    { id: "cit_1", layer: "citation", label: "Lee 2020", status: "ok", doi: "10.1000/lee" },
    { id: "cit_2", layer: "citation", label: "Old 1999", status: "retracted" },
  ],
  edges: [],
  overrides: [],
  pulled: [],
} as unknown as Graph);

describe("copy link", () => {
  test("copies this paper's address and says how long it lasts", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<CopyLink id="p_abc" />);
    expect(screen.getByRole("status")).toHaveTextContent("kept for 7 days");
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/p/p_abc`);
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  test("says so when the browser won't copy", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("no"));
    render(<CopyLink id="p_abc" />);
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Couldn't copy");
  });

  test("a live paper shows it beside Export, an example does not", () => {
    const source = { getGraph: vi.fn(), subscribe: () => () => {}, upload: vi.fn(), persist: vi.fn(), reportUrl: () => null };
    const { unmount } = render(<PaperView graph={demo} live={{ source, paperId: "p_1" }} />);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
    unmount();
    render(<PaperView graph={demo} />);
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
    expect(screen.getByRole("button", { name: /Export/ })).toBeInTheDocument();
  });
});

describe("how to read this tower", () => {
  test("is folded away, in plain words, and on every tower", async () => {
    render(<PaperView graph={demo} />);
    const d = screen.getByText("How to read this tower").closest("details")!;
    expect(d.open).toBe(false);
    expect(d).toHaveTextContent("A claim is only as strong as its weakest main source");
    expect(d).toHaveTextContent("Purple and grey are not failures");
    render(<HowToRead />);
  });
});

describe("a reference list on its own", () => {
  const source = (upload = vi.fn().mockResolvedValue({ id: "p_9" })) => ({ getGraph: vi.fn(), subscribe: vi.fn(), upload, persist: vi.fn(), reportUrl: () => null });

  test("is its own box, sent as references, labelled in history", async () => {
    const s = source();
    const onUploaded = vi.fn();
    const user = userEvent.setup();
    render(<UploadForm source={s} onUploaded={onUploaded} />);
    await user.type(screen.getByLabelText(/Just a reference list/), "1. Lee 2020. A study.");
    await user.click(screen.getByRole("button", { name: "Check references" }));
    expect(s.upload).toHaveBeenCalledWith({ references: "1. Lee 2020. A study." });
    expect(onUploaded).toHaveBeenCalledWith("p_9", { kind: "references", label: "Reference list" });
  });

  test("can't be mixed with another input", async () => {
    const s = source();
    const user = userEvent.setup();
    render(<UploadForm source={s} onUploaded={vi.fn()} />);
    await user.type(screen.getByLabelText(/Just a reference list/), "1. x");
    await user.type(screen.getByLabelText("DOI"), "10.1000/x");
    await user.click(screen.getByRole("button", { name: "Build tower" }));
    expect(s.upload).not.toHaveBeenCalled();
    expect(screen.getByText(/Use only one of/)).toBeInTheDocument();
  });

  test("the summary says only the list was read", () => {
    const g = listOnly();
    render(<TallyPanel tally={tally(g, computeStability(g))} />);
    expect(screen.getByText("Reference list only: no claims were read")).toBeInTheDocument();
    expect(screen.getByText("1 source retracted")).toBeInTheDocument();
  });

  test("the report leaves out claim sections and says why", () => {
    const g = listOnly();
    const r = buildReport(g, computeStability(g), new Date("2026-12-06"));
    expect(r.referencesOnly).toBe(true);
    const md = reportMarkdown(r);
    expect(md).toContain("Only the reference list was read");
    expect(md).not.toContain("## Conclusions");
    expect(md).toContain("**Old 1999**: Retracted");
  });

  test("the PDF sheet does the same", async () => {
    window.print = vi.fn();
    const g = listOnly();
    const user = userEvent.setup();
    render(<ExportMenu graph={g} results={computeStability(g)} />);
    await user.click(screen.getByRole("button", { name: /Export/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Save as PDF" }));
    const sheet = document.getElementById("report-sheet")!;
    expect(sheet).toHaveTextContent("Only the reference list was read");
    expect(sheet).not.toHaveTextContent("Claims and the sources behind them");
  });
});

test("the reference-list line is muted, never the green of an all-clear", () => {
  const g = listOnly();
  render(<TallyPanel tally={tally(g, computeStability(g))} />);
  expect(screen.getByText("Reference list only: no claims were read")).toHaveClass("text-muted");
});
