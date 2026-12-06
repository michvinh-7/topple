"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { BlockResult, Graph } from "@topple/core";
import { buildReport, reportFileName, reportMarkdown } from "../lib/report";
import ReportSheet from "./ReportSheet";
import { Button } from "./ui/button";
import { Dropdown, DropdownItem } from "./ui/dropdown";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Export the tower as it stands on screen: Markdown to download, or a PDF through the browser's own print dialog
 * ("Save as PDF"). The printable report is mounted only after the first PDF request.
 */
export default function ExportMenu({ graph, results, disabled = false }: { graph: Graph; results: Record<string, BlockResult>; disabled?: boolean }) {
  const [sheet, setSheet] = useState(false);
  const [requests, setRequests] = useState(0);
  const report = () => buildReport(graph, results);

  // Print once the sheet is on the page; the browser's file name for a PDF is the page title.
  useEffect(() => {
    if (requests === 0) return;
    const before = document.title;
    document.title = reportFileName(buildReport(graph, results), "pdf").replace(/\.pdf$/, "");
    try {
      window.print();
    } finally {
      document.title = before;
    }
    // Only a new request prints; later changes to the tower just update the hidden sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests]);

  return (
    <>
      <Dropdown
        trigger={
          <Button disabled={disabled}>
            Export <span aria-hidden="true">▾</span>
          </Button>
        }
      >
        <DropdownItem
          onSelect={() => {
            setSheet(true);
            setRequests((n) => n + 1);
          }}
        >
          Save as PDF
        </DropdownItem>
        <DropdownItem
          onSelect={() => {
            const r = report();
            download(reportFileName(r, "md"), reportMarkdown(r));
          }}
        >
          Download Markdown
        </DropdownItem>
      </Dropdown>
      {sheet && createPortal(<ReportSheet report={report()} graph={graph} results={results} />, document.body)}
    </>
  );
}
