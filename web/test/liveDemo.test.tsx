import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import LivePage from "../app/live/page";

const css = readFileSync("app/globals.css", "utf8");

describe("the sample check at the top of the Topple Live page", () => {
  const demo = () => screen.getByRole("figure", { name: "An invented sample check" });

  test("says it is invented and not a live check", () => {
    render(<LivePage />);
    expect(demo()).toHaveTextContent(/invented sample.*not a live check/i);
  });

  test("marks three claims and gives each a verdict card, in the same order", () => {
    render(<LivePage />);
    const marks = [...demo().querySelectorAll("mark")].map((m) => m.getAttribute("data-verdict"));
    expect(marks).toEqual(["holds", "wobbling", "fallen"]);
    const cards = within(demo()).getAllByRole("listitem");
    expect(cards.map((c) => c.querySelector("strong")!.textContent)).toEqual(["Supported", "Shaky", "Unsupported"]);
  });

  test("comes before How it works", () => {
    render(<LivePage />);
    const how = screen.getByRole("heading", { name: "How it works" });
    expect(demo().compareDocumentPosition(how) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("only animates for readers who allow motion, so it is complete without it", () => {
    const motion = css.indexOf("/* Motion:");
    expect(css.slice(motion)).toContain(".demo-mark");
    expect(css.slice(motion)).toContain(".demo-card");
    expect(css.slice(0, motion)).not.toMatch(/\.demo-(mark|card)[^{]*\{[^}]*(animation|opacity)/);
  });
});
