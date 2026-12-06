"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

const HOLDS = "var(--block-holds)";
const WOBBLY = "var(--block-wobbling)";
const FALLEN = "var(--block-fallen)";
const OWN = "var(--block-own)";

function Block({ x, y, w = 18, fill, turn = 0, dashed = false }: { x: number; y: number; w?: number; fill: string; turn?: number; dashed?: boolean }) {
  return (
    <rect
      x={x} y={y} width={w} height={10} rx={2}
      fill={dashed ? "none" : fill}
      stroke={dashed ? "var(--muted)" : "none"}
      strokeDasharray={dashed ? "3 2" : undefined}
      transform={turn ? `rotate(${turn} ${x + w / 2} ${y + 5})` : undefined}
    />
  );
}

/** A few of the tower's own blocks, showing what each group of actions does to them. Decoration: the words say it. */
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" width="64" height="40" viewBox="0 0 64 40" className="shrink-0 overflow-visible">
      {children}
    </svg>
  );
}

interface Group {
  name: string;
  tile: string;
  lead: string;
  glyph: ReactNode;
  actions: [name: string, result: string][];
}

const GROUPS: Group[] = [
  {
    name: "Read it",
    tile: "See why a block stands",
    lead: "Every block shows what it rests on.",
    glyph: (
      <Glyph>
        <Block x={4} y={28} fill={HOLDS} />
        <Block x={26} y={28} fill={HOLDS} />
        <Block x={15} y={16} fill={WOBBLY} />
        <rect x={13} y={14} width={22} height={14} rx={3} fill="none" stroke="var(--text)" strokeWidth={1.5} />
        <Block x={15} y={4} fill={OWN} />
      </Glyph>
    ),
    actions: [
      ["Hover", "The full text, and what connects to it"],
      ["Click", "The verdicts and the quotes behind them"],
      ["+ more", "The sources that don't fit"],
    ],
  },
  {
    name: "Pull it",
    tile: "Watch what falls",
    lead: "Take a block out and see what depended on it.",
    glyph: (
      <Glyph>
        <Block x={4} y={28} fill={HOLDS} />
        <Block x={26} y={28} fill="none" dashed />
        <Block x={52} y={28} w={14} fill={HOLDS} turn={14} />
        <Block x={17} y={14} fill={FALLEN} turn={16} />
      </Glyph>
    ),
    actions: [
      ["Double-click", "Pull a source or a claim"],
      ["Restore", "Put it back from its details"],
    ],
  },
  {
    name: "Challenge it",
    tile: "Disagree with a verdict",
    lead: "You have the last word on every verdict.",
    glyph: (
      <Glyph>
        <Block x={8} y={22} w={34} fill={WOBBLY} />
        <circle cx={44} cy={16} r={8} fill="none" stroke="var(--text)" strokeWidth={2} />
        <path d="M50 22 L57 29" stroke="var(--text)" strokeWidth={2} strokeLinecap="round" />
      </Glyph>
    ),
    actions: [
      ["Check the full text", "For open articles, Claude reads the closest paragraphs"],
      ["Check a passage", "Paste source text and Claude checks that link again"],
      ["Edit link", "Change a verdict, its weight, or delete it"],
      ["Change this block", "Reclassify, pin a score or exclude"],
      ["Ask Claude", "Describe a change, then accept or reject it"],
    ],
  },
  {
    name: "Keep it",
    tile: "Undo, or take it with you",
    lead: "The paper is never changed, only your view of it.",
    glyph: (
      <Glyph>
        <Block x={22} y={28} w={30} fill={HOLDS} />
        <Block x={22} y={16} w={30} fill={HOLDS} />
        <path d="M16 6 C4 8 4 24 15 26" fill="none" stroke="var(--text)" strokeWidth={2} strokeLinecap="round" />
        <path d="M11 3 L17 6 L12 11" fill="none" stroke="var(--text)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Glyph>
    ),
    actions: [
      ["Undo", "Reverse your last edit from the log under the tower"],
      ["Export", "Save the whole result as a PDF or Markdown report"],
    ],
  },
];

/** What you can do in the tower: four tiles, and only the chosen one's actions underneath. */
export default function TowerGuide() {
  const [at, setAt] = useState(0);
  const id = useId();

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (at + step + GROUPS.length) % GROUPS.length;
    setAt(next);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
  }

  return (
    <div className="mt-3">
      <div role="tablist" aria-label="What you can do in the tower" onKeyDown={onKeyDown} className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {GROUPS.map((g, i) => (
          <button
            key={g.name}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === at}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
            className="flex cursor-pointer flex-col items-start gap-3 rounded-lg border border-solid border-line bg-transparent p-3.5 text-left text-ink hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-selected:border-ink aria-selected:bg-stage"
          >
            {g.glyph}
            <span>
              <strong className="block text-[15px]">{g.name}</strong>
              <span className="mt-0.5 block text-[13px] leading-snug text-muted">{g.tile}</span>
            </span>
          </button>
        ))}
      </div>
      {GROUPS.map((g, i) => (
        <div
          key={g.name}
          role="tabpanel"
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          hidden={i !== at}
          className="mt-2 rounded-lg border border-solid border-line bg-stage p-4 sm:p-5"
        >
          <p className="m-0 text-lg font-bold leading-snug">{g.lead}</p>
          <dl className="m-0 mt-3">
            {g.actions.map(([name, result]) => (
              <div key={name} className="grid gap-x-4 gap-y-1 border-0 border-t border-solid border-line py-2.5 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-center">
                <dt>
                  <span className="inline-block rounded-md border border-solid border-line bg-panel px-2 py-1 text-[13px] font-semibold">{name}</span>
                </dt>
                <dd className="m-0 text-sm text-muted">{result}</dd>
              </div>
            ))}
          </dl>
          <a href="#demo" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent">
            Try it on the tower
          </a>
        </div>
      ))}
    </div>
  );
}
