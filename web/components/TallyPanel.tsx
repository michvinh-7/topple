import { nothingChecked, referencesOnly, webPagesNote, type Tally } from "../lib/tally";
import { Swatch } from "./Legend";

const noun = (n: number, one: string, many: string) => (n === 1 ? one : many);

export default function TallyPanel({ tally, className = "" }: { tally: Tally; className?: string }) {
  const rows = [
    { n: tally.retracted, text: `${tally.retracted} ${noun(tally.retracted, "source", "sources")} retracted`, bg: "var(--block-fallen)" },
    { n: tally.notFound, text: `${tally.notFound} ${noun(tally.notFound, "source", "sources")} not found`, bg: "var(--block-unscored)" },
    { n: tally.unresolved, text: `${tally.unresolved} ${noun(tally.unresolved, "source", "sources")} couldn't be looked up`, bg: "var(--block-unscored)" },
    { n: tally.unchecked, text: `${tally.unchecked} ${noun(tally.unchecked, "source", "sources")} not checked for retraction`, bg: "var(--block-holds)", dashed: true },
    { n: tally.cantVerify, text: `${tally.cantVerify} ${noun(tally.cantVerify, "link", "links")} can't verify`, bg: "var(--block-unverified)" },
  ].filter((r) => r.n > 0);
  const risk = tally.conclusionsAtRisk > 0;
  const nothing = nothingChecked(tally);
  const why = webPagesNote(tally);
  return (
    <section aria-label="What this check found" className={`box-border max-w-[260px] shrink-0 text-right ${className}`}>
      <p className="m-0 mb-2 text-sm font-bold">What this check found</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13.5px]">
        {rows.map((r) => (
          <li key={r.text}>
            <Swatch bg={r.bg} dashed={r.dashed} />
            {r.text}
          </li>
        ))}
        <li className={`font-semibold ${rows.length ? "mt-1" : ""} ${risk ? "text-danger" : nothing || referencesOnly(tally) ? "text-muted" : "text-ok"}`}>
          {risk
            ? `${tally.conclusionsAtRisk} of ${tally.conclusions} conclusions at risk`
            : nothing
              ? "Nothing could be checked"
              : referencesOnly(tally)
                ? "Reference list only: no claims were read"
                : tally.conclusions > 0
                  ? "No conclusions at risk"
                  : "No conclusions yet"}
        </li>
      </ul>
      {why && <p className="m-0 mt-1 text-[13px] text-muted">{why}</p>}
    </section>
  );
}
