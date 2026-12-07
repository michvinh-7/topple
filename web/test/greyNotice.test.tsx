import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Graph } from "@topple/core";
import CheckPage from "../app/check/page";
import PaperView from "../components/PaperView";

const WEB = { status: "unresolved", evidence: { extracted_kind: "web", reference: "A page. https://example.org/a" } };
const BOOK = { status: "unresolved", evidence: { extracted_kind: "book", reference: "A book." } };
const OK = { status: "ok" };
const graph = (sources: object[], extra: object = {}): Graph => ({
  paper: { id: "t" },
  integrity: { status: "clean" },
  nodes: [
    ...sources.map((s, i) => ({ id: `r${i}`, layer: "citation", label: `Source ${i}`, ...s })),
    { id: "c1", layer: "claim", kind: "cited", text: "The union has 55 members." },
    { id: "k1", layer: "conclusion", text: "It should act." },
  ],
  edges: [
    ...sources.map((_, i) => ({ from: `r${i}`, to: "c1", role: "central", verdict: "cant_verify" })),
    { from: "c1", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
  ...extra,
} as unknown as Graph);

const BUTTON = { name: "Check one by pasting from it" };
const api = () => vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
afterEach(() => vi.unstubAllEnvs());

describe("why a paper's tower has grey sources", () => {
  test("says how many are grey, that grey isn't wrong, and how many are web pages", () => {
    api();
    render(<PaperView graph={graph([OK, WEB, BOOK])} />);
    expect(screen.getByText("2 of 3 sources are grey: not checked, which doesn't mean wrong.")).toBeInTheDocument();
    expect(screen.getByText("Topple looks sources up in research databases. 1 of these is a web page.")).toBeInTheDocument();
  });

  test.each([
    [[OK, WEB], "1 of 2 sources is grey: not checked, which doesn't mean wrong.", "Topple looks sources up in research databases. It is a web page."],
    [[WEB, WEB], "2 of 2 sources are grey: not checked, which doesn't mean wrong.", "Topple looks sources up in research databases. All of them are web pages."],
    [[OK, BOOK], "1 of 2 sources is grey: not checked, which doesn't mean wrong.", "Topple looks sources up in research databases."],
  ])("words the counts", (sources, title, detail) => {
    render(<PaperView graph={graph(sources)} />);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(detail)).toBeInTheDocument();
  });

  test("the button opens the first grey source, where a passage can be checked", async () => {
    api();
    render(<PaperView graph={graph([OK, WEB])} />);
    await userEvent.click(screen.getByRole("button", BUTTON));
    expect(screen.getByRole("button", { name: "Check a passage" })).toBeInTheDocument();
    expect(screen.getByText(/Topple hasn't read this page/)).toBeInTheDocument();
  });

  test("no button without a server to check with", () => {
    render(<PaperView graph={graph([OK, WEB])} />);
    expect(screen.queryByRole("button", BUTTON)).toBeNull();
  });

  test("says nothing when no source is grey, or on the home page", () => {
    api();
    const { unmount } = render(<PaperView graph={graph([OK])} />);
    expect(screen.queryByText(/not checked, which doesn't mean wrong/)).toBeNull();
    unmount();
    render(<PaperView graph={graph([OK, WEB])} compact />);
    expect(screen.queryByText(/not checked, which doesn't mean wrong/)).toBeNull();
  });

  test("a source the reader has coloured no longer counts as grey", () => {
    api();
    const pinned = { overrides: [{ op: "pin", by: "user", node: "r1", value: 1, reason: "x" }] };
    render(<PaperView graph={graph([OK, WEB], pinned)} />);
    expect(screen.queryByText(/not checked, which doesn't mean wrong/)).toBeNull();
  });
});

test("the check page says what will show as grey before anything is uploaded", () => {
  render(<CheckPage />);
  expect(screen.getByText("Works best on papers that cite journal articles. Web pages, and many books and reports, will show as grey.")).toBeInTheDocument();
});
