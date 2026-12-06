"use client";

import { useState } from "react";
import { Button } from "./ui/button";

/** Copies this paper's address. Results are kept on the server for a week, so the note says so. */
export default function CopyLink({ id }: { id: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${encodeURIComponent(id)}`);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <Button onClick={copy}>{state === "copied" ? "Link copied" : "Copy link"}</Button>
      <span role="status" className="text-[13px] text-muted">
        {state === "failed"
          ? "Couldn't copy. The address bar has the link."
          : "Anyone with the link can open this result. It is kept for 7 days."}
      </span>
    </>
  );
}
