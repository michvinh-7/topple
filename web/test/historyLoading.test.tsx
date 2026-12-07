import { act, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import HistoryPage from "../app/history/page";
import LibrarySearch from "../components/LibrarySearch";
import SiteHeader from "../components/SiteHeader";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.useRealTimers());

test("the top bar has a Home link", () => {
  render(<SiteHeader />);
  expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
});

test("while the library loads there are placeholders, and a slow server is explained", async () => {
  vi.useFakeTimers();
  render(<LibrarySearch apiUrl="http://api" fetchFn={vi.fn(() => new Promise<Response>(() => {}))} />);
  expect(screen.getByText("Loading checked papers…")).toBeInTheDocument();
  expect(screen.getAllByTestId("placeholder-row")).toHaveLength(3);
  expect(screen.queryByText(/up to half a minute/)).toBeNull();
  await act(async () => void vi.advanceTimersByTime(4000));
  expect(screen.getByText(/up to half a minute/)).toBeInTheDocument();
});

test("placeholders go once the papers arrive", async () => {
  const row = { id: "a", title: "A paper", doi: "10.1/x", created_at: "2026-12-03T00:00:00Z", sources: 3, claims: 2, conclusions: 1, retracted: 1 };
  render(<LibrarySearch apiUrl="http://api" fetchFn={vi.fn().mockResolvedValue(new Response(JSON.stringify([row])))} />);
  expect(await screen.findByText("A paper")).toBeInTheDocument();
  expect(screen.queryByTestId("placeholder-row")).toBeNull();
});

test("the history page keeps both lists", () => {
  render(<HistoryPage />);
  expect(screen.getByRole("heading", { level: 2, name: "On this device" })).toBeInTheDocument();
});
