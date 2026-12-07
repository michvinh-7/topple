"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { applyOverrides, type BlockResult, type Graph } from "@topple/core";
import { greyNote } from "../lib/greyNote";
import { useCheckReplay } from "../lib/useCheckReplay";
import { useTower } from "../lib/towerState";
import { useRetractionFall } from "../lib/useRetractionFall";
import { useLiveStream, usePersist, type Live } from "../lib/useLivePaper";
import AdjustPanel from "./AdjustPanel";
import BlockCard from "./BlockCard";
import CheckReplay from "./CheckReplay";
import CopyLink from "./CopyLink";
import ExportMenu from "./ExportMenu";
import GreyNotice from "./GreyNotice";
import HowToRead from "./HowToRead";
import OverrideLog from "./OverrideLog";
import ProgressStrip from "./ProgressStrip";
import RetractionReplay from "./RetractionReplay";
import Stage from "./Stage";
import WhatHappened from "./WhatHappened";
import { Button } from "./ui/button";
import Tower from "./Tower";

export default function PaperView({
  graph,
  live,
  tabs,
  caption,
  headline,
  compact = false,
  replay = false,
  onSnapshot,
}: {
  graph: Graph;
  live?: Live;
  /** Rendered above the stage, left of the tally caption. */
  tabs?: ReactNode;
  /** Source line under the stage. */
  caption?: ReactNode;
  /** One-sentence result above the tower (the demo). */
  headline?: string;
  /** Home page: fold the colour key, the Ask Claude bar and an empty override log away, so the tower leads. */
  compact?: boolean;
  /** Home page: open before the retraction and let the reader apply it. */
  replay?: boolean;
  /** Called when the graph, scores or run status change (live mode uses it to keep the history entry current). */
  onSnapshot?(s: { graph: Graph; results: Record<string, BlockResult>; done: boolean; failed: boolean }): void;
}) {
  const { persist, saveError } = usePersist(live);
  const tower = useTower(graph, persist);
  const progress = useLiveStream(live, tower.dispatch);
  const done = progress.stages.score === "done";
  const failed = progress.error !== null;
  useEffect(() => {
    onSnapshot?.({ graph: tower.graph, results: tower.results, done, failed });
  }, [onSnapshot, tower.graph, tower.results, done, failed]);
  const [selected, setSelected] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);
  const logHeading = useId();
  const adjustId = useId();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const overrides = tower.graph.overrides ?? [];
  const cardOpen = selected !== null && applyOverrides(tower.graph).graph.nodes.some((n) => n.id === selected);
  const fall = useRetractionFall(tower, replay);
  const [wholeTower, setWholeTower] = useState(false);
  const focus = useMemo(
    () => (fall.plan && (fall.phase === "falling" || fall.phase === "after") && !wholeTower ? new Set([...fall.plan.steps.flat(), ...fall.plan.standing]) : null),
    [fall.plan, fall.phase, wholeTower],
  );
  // A paper's own page opens on its result and offers the replay, once the check has finished.
  const check = useCheckReplay(tower, !compact && !replay && !failed && (!live || done));
  const checkRunning = check.phase === "before" || check.phase === "falling" || check.phase === "after";
  const checkFocus = check.plan && (check.phase === "falling" || check.phase === "after") && !wholeTower ? check.plan.focus : null;
  const shown = checkRunning ? check.view : fall.view;
  const stageTop = useRef<HTMLDivElement>(null);
  const start = (run: () => void, target: string) => {
    setSelected(null);
    setWholeTower(false);
    // Scroll only as far as needed to see the sources and the conclusions move.
    stageTop.current?.querySelector(target)?.scrollIntoView?.({ behavior: "smooth", block: target === ".tower-frame" ? "nearest" : "start" });
    run();
  };
  const play = () => start(fall.play, ".tower-frame");
  // A pull or an edit ends the replay, so the home page offers the example back as it was.
  const changed = (tower.graph.overrides ?? []).length > 0 || (tower.graph.pulled ?? []).length > 0;
  const reset = () => {
    tower.dispatch({ type: "load", graph });
    fall.rewind();
    setSelected(null);
    setWholeTower(false);
  };
  // Cards and pulls act on the real tower, so touching a block first skips to it.
  const select = (id: string) => {
    fall.skip();
    check.stop();
    setWholeTower(true);
    setSelected(id);
  };
  const stageHeadline =
    fall.plan && fall.phase !== "after"
      ? fall.plan.conclusions.total === 1
        ? "Before the retraction, the conclusion stands."
        : `Before the retraction, all ${fall.plan.conclusions.total} conclusions stand.`
      : headline;
  // Not on the home page, and not while a live check is still looking sources up.
  const grey = compact || (live && !done) ? null : greyNote(applyOverrides(tower.graph).graph, tower.results);
  const checkGrey = process.env.NEXT_PUBLIC_API_URL && grey?.first ? () => select(grey.first!) : undefined;
  const adjustPanel = (
    <AdjustPanel
      state={tower}
      paperId={live?.paperId ?? String(tower.graph.paper.id)}
      onAccept={(ops) => tower.dispatch({ type: "apply", ops })}
      onPreview={(changed) => setHighlight(changed ?? [])}
    />
  );
  return (
    <div className="paper-view">
      {live && (
        <ProgressStrip
          stages={progress.stages}
          error={progress.error}
          warnings={progress.warnings + tower.dropped}
          counts={{
            sources: tower.graph.nodes.filter((n) => n.layer === "citation").length,
            claims: tower.graph.nodes.filter((n) => n.layer === "claim").length,
            conclusions: tower.graph.nodes.filter((n) => n.layer === "conclusion").length,
          }}
        />
      )}
      {saveError && <p role="alert">{saveError}</p>}
      {/* The open card shows the same error itself; show it here only when no card is open. */}
      {tower.error && !cardOpen && <p role="alert">{tower.error}</p>}
      <div className="paper-main" ref={stageTop}>
        <Stage
          state={shown}
          towerBar={
            check.plan && check.phase !== "off" ? (
              <div data-check-replay className="scroll-mt-3">
                <CheckReplay
                  plan={check.plan}
                  phase={check.phase}
                  onPlay={() => start(check.play, "[data-check-replay]")}
                  onSkip={check.skip}
                  onShowAll={checkFocus ? () => setWholeTower(true) : undefined}
                />
              </div>
            ) : undefined
          }
          tabs={tabs}
          caption={caption}
          headline={stageHeadline}
          notice={grey ? <GreyNotice note={grey} onCheck={checkGrey} /> : undefined}
          replay={
            fall.plan && fall.phase !== "off" ? (
              <RetractionReplay
                plan={fall.plan}
                phase={fall.phase}
                onPlay={play}
                onRewind={fall.rewind}
                onShowAll={focus ? () => setWholeTower(true) : undefined}
              />
            ) : replay && changed ? (
              <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 pb-2">
                <p className="m-0 text-[15px] text-muted">You&apos;ve changed the tower.</p>
                <Button onClick={reset}>Reset tower</Button>
              </div>
            ) : undefined
          }
          actions={
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
              <ExportMenu graph={tower.graph} results={tower.results} disabled={live !== undefined && !done} />
              {live && <CopyLink id={live.paperId} />}
            </div>
          }
          compact={compact}
          adjust={
            compact ? (
              <div className="flex flex-col gap-3 border-0 border-t border-solid border-line py-3">
                <Button
                  className="self-start"
                  aria-expanded={adjustOpen}
                  aria-controls={adjustId}
                  onClick={() => setAdjustOpen((o) => !o)}
                >
                  Ask Claude to adjust
                </Button>
                {/* Hidden, not unmounted: a half-typed instruction or a pending proposal survives closing it. */}
                <div id={adjustId} hidden={!adjustOpen} className="-mb-3">
                  {adjustPanel}
                </div>
              </div>
            ) : (
              adjustPanel
            )
          }
        >
          <Tower
            state={shown}
            layoutResults={tower.results}
            selected={selected}
            highlight={highlight}
            focus={focus ?? checkFocus}
            links={checkFocus ? check.plan!.links : undefined}
            onSelect={select}
            onPull={(id) => {
              fall.skip();
              check.stop();
              // A slow double-click may have opened this block's evidence already; pulling is all it asks for.
              setSelected((s) => (s === id ? null : s));
              tower.dispatch({ type: "pull", id });
            }}
          />
        </Stage>
        {cardOpen && (
          <BlockCard
            state={tower}
            id={selected}
            sinking={tower.sinking(selected)}
            onPull={(id) => tower.dispatch({ type: "pull", id })}
            onRestore={(id) => tower.dispatch({ type: "restore", id })}
            onClose={() => setSelected(null)}
            onApply={(ops) => tower.dispatch({ type: "apply", ops })}
          />
        )}
      </div>
      {!compact && <HowToRead />}
      <div className="mt-6">
        <WhatHappened graph={tower.graph} />
      </div>
      {/* On the home page the log appears with the first change; on a paper's page it is always there. */}
      {(!compact || overrides.length > 0) && (
        <section aria-labelledby={logHeading} className="mt-8">
          <h2 id={logHeading} className="mb-2 mt-0 text-base font-bold [font-stretch:100%]">Override log</h2>
          <OverrideLog overrides={overrides} nodes={tower.graph.nodes} />
          <Button className="mt-3" disabled={overrides.length === 0} onClick={() => tower.dispatch({ type: "undo" })}>
            Undo last change
          </Button>
        </section>
      )}
    </div>
  );
}
