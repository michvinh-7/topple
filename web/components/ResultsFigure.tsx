import Link from "next/link";
import type { EvalSummary } from "../lib/evalSummary";
import PlayOnce from "./PlayOnce";

/** Every figure drawn here. If the results file lacks one, nothing is shown. */
const CLAIMS = ["scifact_false_supported", "scifact_supported_flagged", "scifact_two_way", "scifact_baseline"];
const RETRACTIONS = ["retraction_recall", "clean_flagged"];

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

function Count({ n, d, size, children }: { n: number; d: number; size: string; children: string }) {
  return (
    <>
      <p className={`m-0 ${size} font-light leading-none tracking-[-0.03em] tabular-nums`}>
        {n} of {d}
      </p>
      <p className="m-0 mt-2.5 max-w-[22em] text-[19px] font-semibold leading-snug">{children}</p>
    </>
  );
}

/** The two claim-grading errors drawn claim by claim, with what they are compared against. */
export function ClaimFigure({ summary, size = "text-[clamp(48px,6vw,72px)]" }: { summary: EvalSummary; size?: string }) {
  const found = CLAIMS.map((id) => summary.measures.find((m) => m.id === id));
  if (!found.every((m) => m !== undefined)) return null;
  const [passed, flagged, sorted, baseline] = found;
  return (
    <>
      <PlayOnce>
        <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
          <div className="min-w-0">
            <Count n={passed.numerator} d={passed.denominator} size={size}>
              unsupported claims slipped through as supported
            </Count>
            <Squares total={passed.denominator} marked={passed.numerator} color="bg-block-fallen" label={`Passed: ${passed.denominator} squares, ${passed.numerator} highlighted`} />
          </div>
          <div className="min-w-0">
            <Count n={flagged.numerator} d={flagged.denominator} size={size}>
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
    </>
  );
}

/** The home page's results: the claim figure, then the retraction check in one line. */
export default function ResultsFigure({ summary }: { summary: EvalSummary | null }) {
  if (!summary) return null;
  const found = [...CLAIMS, ...RETRACTIONS].map((id) => summary.measures.find((m) => m.id === id));
  if (!found.every((m) => m !== undefined)) return null;
  const [caught, clean] = found.slice(CLAIMS.length);
  return (
    <section aria-labelledby="results" className="py-16 md:py-24">
      <h2 id="results" className="m-0 mb-10 text-[clamp(28px,3.4vw,44px)] font-bold leading-[1.05] tracking-[-0.02em]">
        It rarely passes a bad citation.
      </h2>
      <ClaimFigure summary={summary} />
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
        <Link href="/evidence" className="text-base text-accent">
          All the evidence and its limits
        </Link>
      </div>
    </section>
  );
}
