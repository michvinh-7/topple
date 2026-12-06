import type { EvalSummary } from "../lib/evalSummary";

/** The headline ids, in display order. A row appears only if the summary has its measure. */
const TILES = ["retraction_recall", "clean_flagged", "fabrication_caught"] as const;

/** A full-width blue band: the three headline results at display size. The same blue in both themes. */
export default function HeroNumbers({ summary }: { summary: EvalSummary | null }) {
  if (!summary) return null;
  const tiles = TILES.map((id) => summary.measures.find((m) => m.id === id)).filter((m) => m !== undefined);
  if (tiles.length === 0) return null;
  return (
    <section aria-labelledby="measured" className="bg-band py-16 text-band-ink md:py-24">
      <div className="mx-auto box-border w-full max-w-[1200px] px-4 sm:px-8">
        <h2 id="measured" className="m-0 mb-10 text-[clamp(28px,3.4vw,44px)] font-normal leading-[1.1] tracking-[-0.015em] [font-stretch:100%] md:mb-14">
          Measured results
        </h2>
        {/* Still a table: each row is a label (th) and its figure (td). Laid out as three columns, figure over label. */}
        <table className="block w-full text-left tabular-nums">
          <tbody className="grid gap-10 md:grid-cols-3 md:gap-0">
            {tiles.map((m, i) => (
              <tr
                key={m.id}
                className={`flex flex-col-reverse justify-end ${i > 0 ? "md:border-0 md:border-l md:border-solid md:border-band-line md:pl-8" : ""}`}
              >
                <th scope="row" className="mt-4 max-w-[15em] p-0 text-left text-[17px] font-medium leading-snug text-band-muted">
                  {m.label}
                </th>
                <td className="whitespace-nowrap p-0 text-[clamp(44px,5.6vw,88px)] font-light leading-[0.95] tracking-[-0.04em] [font-stretch:108%]">
                  {m.numerator} of {m.denominator}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="m-0 mt-12 text-sm text-band-muted">
          Measured {summary.date} against Crossref&apos;s retraction records.{" "}
          <a href="/trust" className="text-band-link">
            What this does and doesn&apos;t show
          </a>
        </p>
      </div>
    </section>
  );
}
