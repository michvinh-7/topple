import { afterEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CheckPage from "../app/check/page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const original = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = original;
});

test("the check page has the title, the form, the three steps and the limits", () => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test";
  render(<CheckPage />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Check yourown paper.");
  expect(screen.getByLabelText(/DOI/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Build tower" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "What happens next" })).toBeInTheDocument();
  expect(screen.getByText("Read the paper")).toBeInTheDocument();
  expect(screen.getByText(/PDFs up to 20 MB and 300 pages/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /What this does and doesn't show/ })).toHaveAttribute("href", "/evidence");
});

test("the check page has no Check button in its header, since you are already here", () => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test";
  render(<CheckPage />);
  expect(screen.queryByRole("link", { name: "Check a paper" })).toBeNull();
});

test("demo-only mode hides uploads and explains why", () => {
  delete process.env.NEXT_PUBLIC_API_URL;
  render(<CheckPage />);
  expect(screen.getByText(/Uploads open when the pipeline is live/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/DOI/)).toBeNull();
});
