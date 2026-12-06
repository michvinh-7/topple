import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { computeStability, sinkingSources, type Graph, type Override } from "@topple/core";
import BlockCard from "../components/BlockCard";
import PaperView from "../components/PaperView";
import { GREEN_WARNING, GREY_PIN, greyOps, greyPin, suggestion } from "../lib/greyPassage";
import { passageOverride } from "../lib/passage";
import { createFixtureSource, type PaperSource } from "../lib/source";
import { initTower } from "../lib/towerState";

const QUOTE = "In our trial, tutoring raised exam scores.";
const graph: Graph = {
  paper: { id: "t", title: "A paper" },
  integrity: { status: "clean" },
  nodes: [
    { id: "g1", layer: "citation", status: "unresolved", label: "Grey 2020" },
    { id: "g2", layer: "citation", status: "not_found", label: "Gone 2019" },
    { id: "r1", layer: "citation", status: "ok", label: "Fine 2021" },
    { id: "c1", layer: "claim", kind: "cited", text: "Tutoring improves exam scores." },
    { id: "c2", layer: "claim", kind: "cited", text: "Sleep improves memory." },
    { id: "k1", layer: "conclusion", text: "Support helps students." },
  ],
  edges: [
    { from: "g1", to: "c1", role: "central", verdict: "cant_verify" },
    { from: "g1", to: "c2", role: "context", verdict: "cant_verify" },
    { from: "g2", to: "c2", role: "central", verdict: "cant_verify" },
    { from: "r1", to: "c1", role: "central", verdict: "supported", evidence: { quote: "Words.", source: "abstract" } },
    { from: "c1", to: "k1", role: "central" },
    { from: "c2", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
};

const answer = (body: object) => vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify(body), { status: 200 }));

function card(id: string, g: Graph = graph) {
  const onApply = vi.fn();
  const onPull = vi.fn();
  const state = initTower(g);
  render(
    <BlockCard state={state} id={id} sinking={sinkingSources(state.graph, state.results, id)}
      onPull={onPull} onRestore={() => {}} onClose={() => {}} onApply={onApply} />,
  );
  return { onApply, onPull };
}

async function grade(body: object) {
  const fetch = answer(body);
  vi.stubGlobal("fetch", fetch);
  await userEvent.click(screen.getByRole("button", { name: "Check a passage" }));
  await userEvent.type(screen.getByRole("textbox", { name: /passage from this source/i }), QUOTE);
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
  await screen.findByText("What should the tower do with this source?");
  return fetch;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("what a verdict suggests", () => {
  test("supported suggests green, partly yellow, anything else removing it", () => {
    expect([suggestion("supported"), suggestion("partly"), suggestion("contradicted"), suggestion("cant_verify")]).toEqual([
      "green", "yellow", "remove", "remove",
    ]);
  });

  test("a pin lands in the band it names, and is the reader's, with the quote as the reason", () => {
    const stable = (v: number) => computeStability({ ...graph, overrides: [{ op: "pin", by: "user", node: "g1", value: v, reason: "x" }] }).g1.state;
    expect([stable(GREY_PIN.green), stable(GREY_PIN.yellow)]).toEqual(["stable", "wobbling"]);
    const op = greyPin("g1", "yellow", QUOTE, "partly");
    expect(op).toMatchObject({ op: "pin", by: "user", node: "g1", value: 0.7, reason: `From a passage you pasted: “${QUOTE}”` });
    expect(greyPin("g1", "green", null, "supported").reason).toMatch(/^From a passage you pasted\./);
  });

  test("a green pin alone leaves the claim unscored; with the verdict the claim holds", () => {
    const solo: Graph = { ...graph, edges: graph.edges.filter((e) => e.from !== "r1") };
    expect(computeStability(solo).g1.state).toBe("unresolved");
    expect(computeStability(solo).c1.state).toBe("unscored");
    const pinOnly = computeStability({ ...solo, overrides: [greyPin("g1", "green", QUOTE, "supported")] });
    expect(pinOnly.g1.state).toBe("stable");
    expect(pinOnly.c1.state).toBe("unscored"); // a healthy source's can't-verify link is left out
    const ops = greyOps("g1", "c1", "green", { verdict: "supported", quote: QUOTE, reason: null });
    expect(ops).toEqual([passageOverride(["g1", "c1"], "supported", QUOTE), greyPin("g1", "green", QUOTE, "supported")]);
    expect(computeStability({ ...solo, overrides: ops }).c1.state).toBe("stable");
  });

  test("yellow makes the claim wobble, and a can't-verify result changes only the colour", () => {
    const solo: Graph = { ...graph, edges: graph.edges.filter((e) => e.from !== "r1") };
    const ops = greyOps("g1", "c1", "yellow", { verdict: "partly", quote: QUOTE, reason: null });
    expect(computeStability({ ...solo, overrides: ops }).c1.state).toBe("wobbling");
    expect(greyOps("g1", "c1", "yellow", { verdict: "cant_verify", quote: null, reason: null })).toHaveLength(1);
  });
});

describe("the grey source's card", () => {
  test("offers a passage check only for an unresolved source, and only where there is a server", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    card("g1");
    expect(screen.queryByRole("button", { name: "Check a passage" })).toBeNull();
  });

  test("a source that was not found gets removal only, no passage tool", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    card("g2");
    expect(screen.queryByRole("button", { name: "Check a passage" })).toBeNull();
    expect(screen.getByText(/A pasted passage can't change that/)).toBeInTheDocument();
  });

  test("a source that resolved has no such section", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    card("r1");
    expect(screen.queryByText("Set its colour from a passage")).toBeNull();
  });

  test("lets the reader pick which claim the passage should back, and grades that one", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    card("g1");
    await userEvent.click(screen.getByRole("button", { name: "Check a passage" }));
    await userEvent.selectOptions(screen.getByRole("combobox"), "c2");
    await userEvent.type(screen.getByRole("textbox", { name: /passage from this source/i }), QUOTE);
    const fetch = answer({ verdict: "supported", quote: QUOTE, reason: "Stated." });
    vi.stubGlobal("fetch", fetch);
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    await screen.findByText("What should the tower do with this source?");
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ claim: "Sleep improves memory.", passage: QUOTE });
  });

  test("supported: green is suggested, carries the warning, and applies the reader's pin", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const { onApply, onPull } = card("g1");
    await grade({ verdict: "supported", quote: QUOTE, reason: "Stated." });
    const status = screen.getByRole("status");
    expect(within(status).getByText("Supported")).toBeInTheDocument();
    const green = within(status).getByRole("button", { name: /Turn it green/ });
    expect(green).toHaveTextContent("(suggested)");
    expect(green).toHaveAccessibleDescription(new RegExp(GREEN_WARNING.replace(/[.'/]/g, "\\$&")));
    expect(onApply).not.toHaveBeenCalled(); // nothing changes until the reader chooses
    await userEvent.click(green);
    expect(onApply).toHaveBeenCalledWith([
      passageOverride(["g1", "c1"], "supported", QUOTE),
      greyPin("g1", "green", QUOTE, "supported"),
    ] satisfies Override[]);
    expect(onPull).not.toHaveBeenCalled();
    expect(within(status).getByRole("button", { name: /Turn it yellow/ })).toBeDisabled();
  });

  test("partly suggests yellow", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const { onApply } = card("g1");
    await grade({ verdict: "partly", quote: QUOTE, reason: "Some." });
    const yellow = screen.getByRole("button", { name: /Turn it yellow/ });
    expect(yellow).toHaveTextContent("(suggested)");
    await userEvent.click(yellow);
    expect(onApply.mock.calls[0][0].at(-1)).toMatchObject({ op: "pin", node: "g1", value: 0.7 });
  });

  test("contradicted suggests removing it, which pulls the source", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const { onApply, onPull } = card("g1");
    await grade({ verdict: "contradicted", quote: null, reason: "The opposite." });
    const remove = screen.getByRole("button", { name: /Remove it from the tower/ });
    expect(remove).toHaveTextContent("(suggested)");
    await userEvent.click(remove);
    expect(onPull).toHaveBeenCalledWith("g1");
    expect(onApply).not.toHaveBeenCalled();
  });
});

describe("a change to a grey source is saved with the paper", () => {
  test("a live paper persists the pin and the pull it was given", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const persist = vi.fn().mockResolvedValue(undefined);
    const source: PaperSource = { ...createFixtureSource({}), persist };
    render(<PaperView graph={graph} live={{ source, paperId: "p_9" }} />);
    await act(async () => {
      screen.getByLabelText(/^Grey 2020/).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await grade({ verdict: "partly", quote: QUOTE, reason: "Some." });
    await userEvent.click(screen.getByRole("button", { name: /Turn it yellow/ }));
    const [id, action] = persist.mock.calls.at(-1)!;
    expect(id).toBe("p_9");
    expect(action).toEqual({
      type: "apply",
      ops: [passageOverride(["g1", "c1"], "partly", QUOTE), greyPin("g1", "yellow", QUOTE, "partly")],
    });
    // The change shows in the log, and in the history summary the same graph feeds.
    expect(screen.getAllByText(/From a passage you pasted/).length).toBeGreaterThan(0);
  });
});
