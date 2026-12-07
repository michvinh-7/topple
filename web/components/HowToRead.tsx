import type { ReactNode } from "react";
import { LEGEND_STATES, Swatch } from "./Legend";

/** The tower's five colours, on the closed row so it reads as a key to what is below. */
const CHIPS = ["holds", "wobbling", "fallen", "unverified", "unscored"];

const ROWS = [
  { name: "Conclusions", what: "what the paper claims in the end", width: "w-8" },
  { name: "Claims", what: "sentences that back them", width: "w-12" },
  { name: "Sources", what: "what those sentences cite", width: "w-16" },
];

const ACTIONS = [
  { how: "Hover", what: "to see what holds a block" },
  { how: "Click", what: "for the evidence" },
  { how: "Double-click", what: "to pull it and watch what falls" },
];

const CARD = "min-w-0 rounded-lg border border-solid border-line bg-panel/50 p-4";
const CARD_TITLE = "m-0 mb-3 text-sm font-bold [font-stretch:100%]";

/**
 * How to read the tower, folded away until wanted: a button when closed, three short cards when open. `tally` adds the
 * counts under them; `inStage` sets it inside the stage rather than as a block of its own.
 */
export default function HowToRead({ tally, inStage = false }: { tally?: ReactNode; inStage?: boolean }) {
  return (
    <details className={`how-to-read group text-sm ${inStage ? "py-1.5" : "mt-4"}`}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-md border border-solid border-accent/60 bg-panel px-3.5 text-[15px] font-semibold transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:min-h-10 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="flex gap-[3px]">
          {CHIPS.map((c) => (
            <i key={c} data-colour-chip="" className="size-2.5 rounded-[2px]" style={{ background: `var(--block-${c})` }} />
          ))}
        </span>
        <span>How to read this tower</span>
        <span aria-hidden="true" className="text-accent transition-transform group-open:rotate-180 motion-reduce:transition-none">
          ▾
        </span>
      </summary>
      <div className="row-in mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className={CARD}>
          <h3 className={CARD_TITLE}>Top to bottom</h3>
          <ul aria-label="Tower rows" className="m-0 flex list-none flex-col gap-3 p-0">
            {ROWS.map((r) => (
              <li key={r.name} className="flex items-center gap-3">
                <span aria-hidden="true" className="flex w-16 shrink-0 justify-center">
                  <i className={`h-4 rounded-[2px] bg-block-own ${r.width}`} />
                </span>
                <span className="min-w-0 leading-snug">
                  <strong className="block">{r.name}</strong>
                  <span className="text-[13px] text-muted">{r.what}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className={CARD}>
          <h3 className={CARD_TITLE}>Colours</h3>
          <ul aria-label={inStage ? "Legend states" : "Colour meanings"} className="m-0 grid list-none gap-x-4 gap-y-2.5 p-0 text-[13.5px] sm:grid-cols-2">
            {LEGEND_STATES.map((s) => (
              <li key={s.label} className="pl-[21px] -indent-[21px] leading-snug">
                <Swatch bg={s.bg} dashed={s.dashed} />
                <span data-label="">{s.label}</span>
                {s.meaning && <span className="block indent-0 text-[12.5px] text-muted">{s.meaning}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className={CARD}>
          <h3 className={CARD_TITLE}>Try it</h3>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {ACTIONS.map((a) => (
              <li key={a.how} className="grid grid-cols-[104px_minmax(0,1fr)] items-baseline gap-2 leading-snug">
                <kbd className="justify-self-start rounded-[3px] border border-solid border-line bg-stage px-1.5 py-0.5 font-mono text-[12px]">{a.how}</kbd>
                <span className="text-muted">{a.what}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <p className="m-0 border-0 border-l-[3px] border-solid border-block-wobbling pl-3 leading-snug">
          <strong>A claim is only as strong as its weakest main source.</strong>
        </p>
        <p className="m-0 border-0 border-l-[3px] border-solid border-block-unverified pl-3 leading-snug">
          <strong>Purple and grey are not failures.</strong> <span className="text-muted">Missing evidence isn&apos;t scored.</span>
        </p>
      </div>
      {tally && <div className="mt-3 mb-2">{tally}</div>}
    </details>
  );
}
