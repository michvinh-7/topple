import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { computeStability } from "@topple/core";
import ExportMenu from "../components/ExportMenu";
import { demo } from "./fixtures";

afterEach(() => vi.restoreAllMocks());
const open = async () => {
  const user = userEvent.setup();
  render(<ExportMenu graph={demo} results={computeStability(demo)} />);
  await user.click(screen.getByRole("button", { name: /Export/ }));
  return user;
};

test("Download Markdown saves a .md file of the tower", async () => {
  const blobs: Blob[] = [];
  URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), "blob:x"));
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toMatch(/^topple-report-.*\.md$/);
  });
  const user = await open();
  await user.click(await screen.findByRole("menuitem", { name: "Download Markdown" }));
  expect(click).toHaveBeenCalledOnce();
  const text = await blobs[0].text();
  expect(text).toContain("## Conclusions");
  expect(text).toContain("## Sources");
});

test("Save as PDF puts the report on the page, titles it for the file name, and prints", async () => {
  let titleWhilePrinting = "";
  window.print = vi.fn(() => {
    titleWhilePrinting = document.title;
  });
  const before = document.title;
  const user = await open();
  expect(document.getElementById("report-sheet")).toBeNull();
  await user.click(await screen.findByRole("menuitem", { name: "Save as PDF" }));
  expect(window.print).toHaveBeenCalledOnce();
  expect(titleWhilePrinting).toMatch(/^topple-report-/);
  expect(document.title).toBe(before);
  const sheet = document.getElementById("report-sheet")!;
  expect(sheet.parentElement).toBe(document.body);
  expect(sheet.querySelector("svg[role=img]")).not.toBeNull();
  expect(sheet).toHaveTextContent("Claims and the sources behind them");
});

test("is disabled while a paper is still being checked", () => {
  render(<ExportMenu graph={demo} results={computeStability(demo)} disabled />);
  expect(screen.getByRole("button", { name: /Export/ })).toBeDisabled();
});
