import type { Metadata } from "next";
import HistoryList from "../../components/HistoryList";
import LibrarySearch from "../../components/LibrarySearch";
import SiteHeader from "../../components/SiteHeader";
import { PAGE, PAGE_TITLE, SECTION_TITLE } from "../../lib/styles";

export const metadata: Metadata = { title: "History · Topple" };

export default function HistoryPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  return (
    <main className={`${PAGE} pb-16`}>
      <SiteHeader />
      <h1 className={`${PAGE_TITLE} mb-8`}>History</h1>
      {/* Side by side on wide screens: what anyone has checked, and what this browser has. */}
      <div className={`grid items-start gap-x-12 gap-y-12 ${apiUrl ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}>
        {apiUrl && <LibrarySearch apiUrl={apiUrl} />}
        <section aria-labelledby="device-h" className="min-w-0">
          <h2 id="device-h" className={`${SECTION_TITLE} mb-1`}>On this device</h2>
          <p className="mb-3 mt-0 text-muted">
            The papers you checked from this device. This list is stored in your browser only, so it isn&apos;t shared and doesn&apos;t follow you to another device. The server keeps each paper for 7 days.
          </p>
          <HistoryList />
        </section>
      </div>
    </main>
  );
}
