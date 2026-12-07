import Link from "next/link";
import type { EvalSummary } from "../lib/evalSummary";
import PlayOnce from "./PlayOnce";

/** Every figure drawn here. If the results file lacks one, nothing is shown. */
const IDS = ["scifact_false_supported", "scifact_supported_flagged", "scifact_two_way", "scifact_baseline", "retraction_recall", "clean_flagged"] as const;

/** One square per claim; the first `marked` are the ones the figure is about. */
function Squares({ total, marked, color, label }: { total: number; marked: number; color: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="mt-5 grid grid-cols-[repeat(auto-fill,12px)] gap-1.5">
      {Array.from({ length: total }, (_, i) => {
        const on = i < marked;
        return (
          <span
            key={i}
            data-testid="square"
            data-marked={on}
            className={`h-3 w-3 rounded-[2px] ${on ? `dot-mark ${color} shadow-[0_0_0_2px_var(--text)]` : "bg-line"}`}
            style={on ? { animationDelay: `${i * 25}ms` } : undefined}
          />
        );
      })}
    </div>
  );
}

function Count({ n, d, children }: { n: number; d: number; children: string }) {
  return (
    <>
      <p className="m-0 text-[clamp(48px,6vw,72px)] font-light leading-none tracking-[-0.03em] tabular-nums">
        {n} of {d}
      </p>
      <p className="m-0 mt-2.5 max-w-[22em] text-[19px] font-semibold leading-snug">{children}</p>
    </>
  );
}

/** The two claim-grading errors drawn claim by claim, then the retraction check in one line. */
export default function ResultsFigure({ summary, evidenceLink = true }: { summary: EvalSummary | null; evidenceLink?: boolean }) {
  if (!summary) return null;
  const found = IDS.map((id) => summary.measures.find((m) => m.id === id));
  if (!found.every((m) => m !== undefined)) return null;
  const [passed, flagged, sorted, baseline, caught, clean] = found;
  return (
    <section aria-labelledby="results" className="py-16 md:py-24">
      <h2 id="results" className="m-0 mb-10 text-[clamp(28px,3.4vw,44px)] font-bold leading-[1.05] tracking-[-0.02em]">
        It rarely passes a bad citation.
      </h2>
      <PlayOnce>
        <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
          <div className="min-w-0">
            <Count n={passed.numerator} d={passed.denominator}>
              unsupported claims slipped through as supported
            </Count>
            <Squares total={passed.denominator} marked={passed.numerator} color="bg-block-fallen" label={`Passed: ${passed.denominator} squares, ${passed.numerator} highlighted`} />
          </div>
          <div className="min-w-0">
            <Count n={flagged.numerator} d={flagged.denominator}>
              good claims were flagged for a second look. That is the price of caution.
            </Count>
            <Squares total={flagged.denominator} marked={flagged.numerator} color="bg-block-wobbling" label={`Flagged: ${flagged.denominator} squares, ${flagged.numerator} highlighted`} />
          </div>
        </div>
      </PlayOnce>
      <p className="m-0 mt-8 max-w-[44em] font-serif text-[17px] leading-relaxed text-muted">
        Sorted correctly:{" "}
        <strong className="text-ink">
          {sorted.numerator} of {sorted.denominator}
        </strong>
        . Flagging everything without reading would score {baseline.numerator} of {baseline.denominator}. SciFact dev set, Claude Sonnet 5.5, abstracts only.
      </p>
      <div className="mt-10 flex flex-wrap items-baseline gap-x-12 gap-y-3 border-0 border-t border-solid border-line pt-6">
        <p className="m-0 text-lg">
          <strong>
            {caught.numerator} of {caught.denominator}
          </strong>{" "}
          recorded retractions caught,{" "}
          <strong>
            {clean.numerator} of {clean.denominator}
          </strong>{" "}
          clean papers flagged.
        </p>
        <p className="m-0 text-[15px] text-muted">Checked against Crossref&apos;s own records, which Topple reads.</p>
        {evidenceLink && (
          <Link href="/trust" className="text-base text-accent">
            All the evidence and its limits
          </Link>
        )}
      </div>
    </section>
  );
}
