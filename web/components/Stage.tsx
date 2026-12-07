"use client";

import { useMemo, useState, type ReactNode } from "react";
import { applyOverrides } from "@topple/core";
import { tally, tallyCaption, webPagesNote } from "../lib/tally";
import { TipSlot } from "../lib/tipSlot";
import type { TowerState } from "../lib/towerState";
import HowToRead from "./HowToRead";
import Legend from "./Legend";
import TallyPanel from "./TallyPanel";

export default function Stage({
  state,
  tabs,
  adjust,
  caption,
  actions,
  headline,
  replay,
  notice,
  towerBar,
  compact = false,
  children,
}: {
  state: TowerState;
  /** Shown left of the tally caption above the stage (the example tabs on the home page). */
  tabs?: ReactNode;
  /** The bottom bar. */
  adjust?: ReactNode;
  /** Source line under the stage. */
  caption?: ReactNode;
  /** Buttons at the right of the line under the stage (Export). */
  actions?: ReactNode;
  /** The result in one sentence, in place of the counts until the reader changes the tower. */
  headline?: string;
  /** The retraction replay controls, under the sentence. */
  replay?: ReactNode;
  /** Why some sources are grey, above the tower. */
  notice?: ReactNode;
  /** Controls inside the stage, directly above the tower (a paper page's replay). */
  towerBar?: ReactNode;
  /** Home page: the colour key and tally fold into "How to read this tower" so the tower fits the first screen. */
  compact?: boolean;
  /** The tower. */
  children: ReactNode;
}) {
  const t = useMemo(() => tally(applyOverrides(state.graph).graph, state.results), [state.graph, state.results]);
  // The sentence describes the check as it came out; after a pull or an edit only the live counts are true.
  const untouched = (state.graph.overrides ?? []).length === 0 && (state.graph.pulled ?? []).length === 0;
  const finding = untouched ? headline : undefined;
  const why = webPagesNote(t);
  const [tipSlot, setTipSlot] = useState<HTMLElement | null>(null);
  return (
    <div className={`stage-wrap flex flex-col ${compact ? "fit-screen" : ""}`}>
      <div className={compact ? "flex flex-col gap-x-6 lg:min-h-16 lg:flex-row lg:items-center lg:justify-between" : "contents"}>
        {finding && (
          <p className={`m-0 font-semibold leading-snug text-ink ${compact ? "max-w-[27em] pb-2 text-[clamp(18px,1.7vw,22px)] tracking-[-0.01em]" : "pb-4 text-lg sm:text-xl"}`}>
            {finding}
          </p>
        )}
        {replay}
      </div>
      {notice}
      <div className={`flex flex-col-reverse gap-x-4 gap-y-1 sm:flex-row sm:items-end sm:justify-between ${tabs ? "" : "pb-2"}`}>
        {tabs ?? <span />}
        <p className={`m-0 text-[15px] tabular-nums text-muted sm:pb-2.5 ${finding ? "sm:hidden" : ""}`}>{tallyCaption(t)}</p>
      </div>
      <div
        className={`relative ${compact ? "" : `border border-solid border-line bg-stage ${tabs ? "rounded-b-lg rounded-tr-lg" : "rounded-lg"}`}`}
      >
        {compact ? (
          <div className="relative md:px-0">
            <HowToRead inStage tally={<TallyPanel tally={t} row />} />
            {/* The free space beside the button: a hovered block's words, so they cover no blocks. */}
            <div
              ref={setTipSlot}
              data-tip-slot=""
              className="pointer-events-none absolute left-[296px] right-0 top-1.5 hidden h-10 items-center overflow-hidden empty:before:text-[13px] empty:before:text-muted empty:before:content-['Hover_a_block_to_read_it_here.'] lg:flex"
            />
          </div>
        ) : (
          <div className="flex items-start justify-between gap-6 px-3.5 pt-3.5 md:px-5 md:pt-4">
            <Legend />
            <TallyPanel tally={t} className="hidden sm:block" />
          </div>
        )}
        {/* The summary panel is hidden on phones; this reason must not be. */}
        {why && !notice && <p className="m-0 px-3.5 pt-3 text-[13px] text-muted sm:hidden">{why}</p>}
        {towerBar}
        <div className={`pb-5 md:pl-[148px] ${compact ? "pt-2 md:pt-1 md:pr-0" : "px-3 pt-6 md:pr-5 md:pt-8"}`}>
          <TipSlot.Provider value={tipSlot}>{children}</TipSlot.Provider>
        </div>
        {adjust && <div className="stage-bar">{adjust}</div>}
      </div>
      {(caption || actions) && (
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          {caption ? <p className="m-0 min-w-0 flex-1 text-[13px] text-muted">{caption}</p> : <span />}
          {actions}
        </div>
      )}
    </div>
  );
}
