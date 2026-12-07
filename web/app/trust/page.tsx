import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import SiteHeader, { btnPrimary } from "../../components/SiteHeader";
import { PAGE, RULED, RULED_ITEM } from "../../lib/styles";
import { loadEvalSummary, percent, type EvalMeasure, type EvalSummary } from "../../lib/evalSummary";

export const metadata: Metadata = { title: "Trust · Topple" };

const H2 = "m-0 text-[clamp(30px,3.6vw,48px)] font-light leading-[1.05] tracking-[-0.025em] [font-stretch:100%]";

function Item({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className={RULED_ITEM}>
      <p className="m-0 text-[19px] font-semibold leading-snug">{title}</p>
      <p className="m-0 mt-2 max-w-[38em] font-serif text-lg leading-relaxed text-muted">{children}</p>
    </li>
  );
}

/** A heading column beside its ruled list from `md` up. */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-12 gap-y-6 pt-20 md:grid-cols-[280px_minmax(0,1fr)] md:pt-24">
      <h2 id={id} className={H2}>{title}</h2>
      {children}
    </section>
  );
}

/** Measures in file order, gathered by group. Ungrouped measures share one unnamed table. */
function grouped(measures: EvalMeasure[]): [string, EvalMeasure[]][] {
  const groups = new Map<string, EvalMeasure[]>();
  for (const m of measures) groups.set(m.group ?? "", [...(groups.get(m.group ?? "") ?? []), m]);
  return [...groups];
}

function MeasureTable({ measures }: { measures: EvalMeasure[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-0 border-b border-solid border-band-line text-band-muted">
            <th className="py-2 pr-4 font-semibold">Measure</th>
            <th className="py-2 pr-4 font-semibold">Result</th>
            <th className="py-2 font-semibold">How it was measured</th>
          </tr>
        </thead>
        <tbody>
          {measures.map((m) => (
            <tr key={m.id} className="border-0 border-b border-solid border-band-line align-top">
              <td className="py-3 pr-4 font-medium">{m.label}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-lg font-bold tabular-nums">
                {m.numerator} of {m.denominator} ({percent(m.numerator, m.denominator)})
                {m.strict && (
                  <span className="block text-xs font-normal text-band-muted">
                    strict: {m.strict.numerator} of {m.strict.denominator}
                  </span>
                )}
              </td>
              <td className="py-3 text-band-muted">{m.how}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TrustView({ summary }: { summary: EvalSummary | null }) {
  return (
    <main className="pb-0">
      <div className={PAGE}>
        <SiteHeader />
        <section className="pb-14 pt-10 md:pb-16">
          <h1 className="rise m-0 text-[clamp(26px,6vw,80px)] leading-[0.98] tracking-[-0.035em]">
            <span className="block font-light text-muted [font-stretch:100%]">What you can trust,</span>
            <span className="block font-extrabold [font-stretch:116%]">and what you can&apos;t.</span>
          </h1>
          <p className="rise rise-late m-0 mt-7 max-w-[34em] font-serif text-[clamp(17px,1.6vw,21px)] leading-[1.55] text-muted">
            Topple checks a paper&apos;s <strong className="text-ink">sources</strong>. It doesn&apos;t judge the paper&apos;s own experiments or whether its argument is sound.
          </p>
        </section>
      </div>

      {summary && (
        <section aria-labelledby="eval" className="bg-band py-16 text-band-ink md:py-24">
          <div className={PAGE}>
            <h2 id="eval" className="m-0 text-[clamp(28px,3.4vw,44px)] font-normal leading-[1.1] tracking-[-0.015em] [font-stretch:100%]">Measured results</h2>
            <p className="m-0 mb-4 mt-3 text-band-muted">Run on {summary.date}.</p>
            {grouped(summary.measures).map(([group, measures]) => (
              <div key={group} className="mt-14 first-of-type:mt-8">
                {group && <h3 className="m-0 mb-2 text-lg font-semibold">{group}</h3>}
                <MeasureTable measures={measures} />
              </div>
            ))}
            {summary.limits.length > 0 && (
              <ul className="mt-12 flex list-disc flex-col gap-1.5 pl-5 text-[15px] text-band-muted">
                {summary.limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <div className={PAGE}>
        <Section id="does" title="What Claude does, and never does">
          <ul className={RULED}>
            <Item title="Does: reads the paper and grades each link">
              Claude pulls out the references, the claims that cite them and the conclusions, then grades whether each cited source supports its claim, from the source&apos;s abstract.
            </Item>
            <Item title="Does: has to show its evidence">
              Every verdict needs a quote that appears word for word in the abstract. Code checks that, not Claude. If the quote isn&apos;t there, the verdict becomes &quot;can&apos;t verify&quot;.
            </Item>
            <Item title="Never: decides whether a source exists or was retracted">
              Registries answer that (OpenAlex, Crossref, PubMed, Retraction Watch data). A reference is only &quot;not found&quot; with positive evidence, such as a dead DOI. Anything else that fails to resolve is shown grey as unresolved.
            </Item>
            <Item title="Never: sets the score">
              Scores come from fixed code: a claim is only as strong as the weakest source it depends on, and background sources can only dent it. The browser and the server give identical results.
            </Item>
            <Item title="Never: follows instructions inside a paper">
              Paper text is treated as data. White, tiny or off-page text is flagged on the paper&apos;s foundation and never changes a score.
            </Item>
          </ul>
        </Section>

        <Section id="limits" title="Known limits">
          <ul className={RULED}>
            <Item title="Abstracts first">A check of a whole paper grades from abstracts. A source with no abstract comes out &quot;can&apos;t verify&quot;. You can then ask again, one link at a time: for articles in Europe PMC&apos;s open-access set, Topple reads the paragraphs closest to the claim; or you can paste a passage for a source that was found, and Topple checks the quote is in your text but can&apos;t confirm the text comes from that source.</Item>
            <Item title="Web pages aren't checked">Sources are looked up in research databases. A web page cited as a source is not fetched. You can paste a passage from it to check a claim against that text.</Item>
            <Item title="Can't verify is left out, not counted against anyone">
              Those links are excluded from the score, so missing evidence never props a block up or knocks it down. A claim left unscored is shown purple when a source was found but couldn&apos;t verify it, and hatched grey when no source was found.
            </Item>
            <Item title="Only as good as the registries">Retractions Topple can see are the ones the registries record. A problem nobody has recorded won&apos;t show up.</Item>
            <Item title="Public limits">PDFs up to 20 MB and 300 pages, 60 references per paper, 3 new papers per visitor per hour, and a daily cap on Claude spend. Links beyond the limits are left ungraded and shown as can&apos;t verify.</Item>
            <Item title="Your papers are kept for 7 days">Uploaded files and results are deleted after a week. The demo paper is kept.</Item>
          </ul>
        </Section>

        <Section id="protect" title="Protections">
          <ul className={RULED}>
            <Item title="PDFs are parsed in a sandbox">Each PDF is read in a separate process with memory and time limits. A hostile file fails its own check and nothing else.</Item>
            <Item title="Your own API key stays with you">If you use your own Anthropic or Gemini key in Settings, it stays in your browser, is sent with each check over HTTPS and is never saved on our server.</Item>
            <Item title="Every change is logged">Pulls and overrides are what-ifs. The paper is unchanged, and the report lists each change, who made it and why.</Item>
          </ul>
        </Section>

        <Section id="report" title="The report">
          <p className="m-0 max-w-[38em] border-0 border-y border-solid border-line py-6 font-serif text-lg leading-relaxed text-muted">
            Each checked paper has a Markdown report you can download. It lists the conclusions that fell, then the sources with problems and the quote behind each verdict, then every override.
          </p>
        </Section>
      </div>

      <section className="mt-24 border-0 border-t border-solid border-line bg-stage py-16 md:mt-32 md:py-20">
        <div className={PAGE}>
          <h2 className="m-0 mb-7 text-[clamp(32px,4.6vw,64px)] font-extrabold leading-none tracking-[-0.025em] [font-stretch:114%]">Check your own paper</h2>
          <Link href="/check" className={btnPrimary}>
            Check a paper
          </Link>
        </div>
      </section>
      <div className={PAGE}>
        <footer className="flex flex-wrap justify-between gap-4 py-8 text-[13px] text-muted">
          <span>Built for SlayHacks 2026</span>
          <p className="m-0">Scores test the paper&apos;s sources, not its own experiments.</p>
        </footer>
      </div>
    </main>
  );
}

export default function TrustPage() {
  return <TrustView summary={loadEvalSummary()} />;
}
