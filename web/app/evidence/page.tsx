import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import PipelineSteps from "../../components/PipelineSteps";
import { ClaimFigure } from "../../components/ResultsFigure";
import SideRail from "../../components/SideRail";
import SiteHeader, { btnPrimary } from "../../components/SiteHeader";
import { loadEvalSummary, percent, type EvalMeasure, type EvalSummary } from "../../lib/evalSummary";
import { LIVE_CREDIT, REPO_URL } from "../../lib/site";
import { PAGE } from "../../lib/styles";

export const metadata: Metadata = { title: "Evidence · Topple" };

const H2 = "m-0 text-[clamp(30px,3.4vw,40px)] font-light leading-[1.05] tracking-[-0.025em]";
const PROSE = "m-0 max-w-[44em] font-serif text-lg leading-relaxed text-muted";

const DIFFERENT = [
  ["Dependencies you can pull on", "Pull a source and every block resting on it wobbles or falls."],
  ["A verdict has to show its quote", "Code checks that the quote appears word for word in the abstract."],
  ["Argue this", "Disagree with a verdict. It moves only if a quote backs you."],
  ["Topple Live", "Check claims in any text you select, from a Chrome extension."],
];

const LIMITS = [
  ["Abstracts first", "A source with no abstract comes out “can’t verify”."],
  ["Web pages aren’t fetched", "Paste a passage to check a claim against it."],
  ["Can’t verify is left out", "Missing evidence never props a block up or knocks it down."],
  ["Only as good as the registries", "An unrecorded problem won’t show up."],
  ["Public limits", "20 MB, 300 pages, 60 references, 3 papers an hour."],
  ["Kept for 7 days", "Uploads and results are then deleted."],
  ["The test set is public", "SciFact has been online since 2020. Claude learned from public text, so it may have met these examples before."],
];

const CLAUDE = [
  ["Claude does", "Extracts references, claims and conclusions, and grades each link from the source’s abstract."],
  ["Claude never", "Decides whether a source exists or was retracted, sets a score, or follows instructions inside a paper."],
];

const PROTECTIONS = [
  ["PDFs are parsed in a sandbox", "Each PDF is read in a separate process with memory and time limits. A hostile file fails its own check and nothing else."],
  ["Your own API key stays with you", "If you use your own Anthropic or Gemini key in Settings, it stays in your browser, is sent with each check over HTTPS and is never saved on our server."],
  ["Every change is logged", "Pulls and overrides are what-ifs. The paper is unchanged, and the report lists each change, who made it and why."],
];

const STACK: [string, string][] = [
  ["Core engine", "Python and TypeScript, one scoring rule, parity-tested in CI"],
  ["Pipeline", "Python 3.12, FastAPI, httpx, PyMuPDF, pydantic, Docker"],
  ["Web", "Next.js 16, React 19, Tailwind 4, TypeScript"],
  ["Extension", "Chrome Manifest V3 side panel"],
  ["Models", "Claude Sonnet 5.5 for extraction and grading, Opus 5.5 for the precomputed demo. Bring your own Anthropic or Gemini key"],
  ["Data", "OpenAlex, Crossref, PubMed, Europe PMC open-access full text, Retraction Watch data"],
  ["Run and ship", "Vercel, Render, Supabase Postgres, GitHub Actions"],
];

/** Short titled notes in as many columns as fit, separated by rules. */
function Notes({ items }: { items: string[][] }) {
  return (
    <div className="grid gap-x-10 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
      {items.map(([title, body]) => (
        <div key={title} className="border-0 border-t border-solid border-line py-[18px]">
          <p className="m-0 text-lg font-semibold">{title}</p>
          <p className="m-0 mt-1.5 font-serif text-[17px] leading-normal text-muted">{body}</p>
        </div>
      ))}
    </div>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="border-0 border-t border-solid border-line">
      <summary className="min-h-11 cursor-pointer py-4 text-[17px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {title}
      </summary>
      <div className="pb-6">{children}</div>
    </details>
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
          <tr className="border-0 border-b border-solid border-line text-muted">
            <th className="py-2 pr-4 font-semibold">Measure</th>
            <th className="py-2 pr-4 font-semibold">Result</th>
            <th className="py-2 font-semibold">How it was measured</th>
          </tr>
        </thead>
        <tbody>
          {measures.map((m) => (
            <tr key={m.id} className="border-0 border-b border-solid border-line align-top">
              <td className="py-3 pr-4 font-medium">{m.label}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-lg font-bold tabular-nums">
                {m.numerator} of {m.denominator} ({percent(m.numerator, m.denominator)})
                {m.strict && (
                  <span className="block text-xs font-normal text-muted">
                    strict: {m.strict.numerator} of {m.strict.denominator}
                  </span>
                )}
              </td>
              <td className="py-3 text-muted">{m.how}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The three folds over the tables. A group no fold claims lands in the last, so no figure is dropped. */
function folds(measures: EvalMeasure[]): [string, [string, EvalMeasure[]][]][] {
  const all = grouped(measures);
  const claim = all.filter(([g]) => g.startsWith("Claim grading"));
  const hidden = all.filter(([g]) => g.startsWith("Hidden-text"));
  const rest = all.filter(([g]) => !g.startsWith("Claim grading") && !g.startsWith("Hidden-text"));
  const references = rest.map(([g]) => /\((\d+ references)\)/.exec(g)?.[1]).find(Boolean);
  const named: [string, [string, EvalMeasure[]][]][] = [
    ["Claim grading: all three test sets", claim],
    [`Retraction and made-up reference checks${references ? ` (${references})` : ""}`, rest],
    ["Hidden-text scan", hidden],
  ];
  return named.filter(([, groups]) => groups.length > 0);
}

function Results({ summary }: { summary: EvalSummary }) {
  return (
    <section aria-labelledby="eval" className="pt-16">
      <h2 id="eval" className={`${H2} mb-8`}>
        Measured results
      </h2>
      <ClaimFigure summary={summary} size="text-[clamp(44px,4.6vw,56px)]" />
      <div className="mt-7">
        {folds(summary.measures).map(([title, groups]) => (
          <Fold key={title} title={title}>
            {groups.map(([group, measures]) => (
              <div key={group} className="mt-6 first:mt-0">
                {group && <h3 className="m-0 mb-2 text-base font-semibold">{group}</h3>}
                <MeasureTable measures={measures} />
              </div>
            ))}
          </Fold>
        ))}
        <Fold title="When these were run, and their limits">
          <p className="m-0 text-muted">Run on {summary.date}.</p>
          <ul className="mb-0 mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[15px] text-muted">
            {summary.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Fold>
      </div>
    </section>
  );
}

export function EvidenceView({ summary }: { summary: EvalSummary | null }) {
  return (
    <main>
      <div className={PAGE}>
        <SiteHeader />
        <section className="pb-14 pt-12">
          <h1 className="rise m-0 text-[clamp(30px,5vw,60px)] leading-[1.02] tracking-[-0.03em]">
            <span className="font-light text-muted [font-stretch:100%]">What you can trust,</span>{" "}
            <span className="font-extrabold [font-stretch:112%]">and what you can&apos;t.</span>
          </h1>
          <p className={`${PROSE} rise rise-late mt-5 max-w-[40em] md:text-xl`}>
            A paper&apos;s conclusions rest on claims, and claims rest on sources. Topple draws that as a tower so you can see what a bad source takes down. It checks{" "}
            <strong className="text-ink">sources</strong>, not the paper&apos;s own experiments.
          </p>
        </section>
      </div>

      <section aria-labelledby="built" className="border-0 border-y border-solid border-line bg-stage py-14">
        <div className={PAGE}>
          <PipelineSteps />
        </div>
      </section>

      <div className={PAGE}>
        <section aria-labelledby="different" className="pt-14">
          <SideRail
            label="What is different"
            className="gap-10"
            heading={
              <>
                <h2 id="different" className={H2}>
                  What is different
                </h2>
                <p className="m-0 mt-2.5 text-muted">Scrolls sideways too.</p>
              </>
            }
          >
            {DIFFERENT.map(([title, body]) => (
              <li key={title} className="flex-[0_0_min(420px,82%)] snap-start border-0 border-t-2 border-solid border-accent pt-[18px]">
                <p className="m-0 text-2xl font-semibold leading-tight">{title}</p>
                <p className="m-0 mt-2.5 font-serif text-lg leading-normal text-muted">{body}</p>
              </li>
            ))}
          </SideRail>
        </section>

        {summary && <Results summary={summary} />}

        <section aria-labelledby="limits" className="pt-16">
          <h2 id="limits" className={`${H2} mb-6`}>
            Known limits
          </h2>
          <Notes items={LIMITS} />
        </section>

        <section aria-label="What Claude does, and never does" className="pt-14">
          <Notes items={CLAUDE} />
          <Fold title="Protections">
            <Notes items={PROTECTIONS} />
          </Fold>
          <Fold title="The report">
            <p className={PROSE}>
              Each checked paper has a Markdown report you can download. It lists the conclusions that fell, then the sources with problems and the quote behind each verdict, then every override.
            </p>
          </Fold>
          <Fold title="Built with">
            <dl className="m-0 grid gap-x-10 md:grid-cols-[180px_minmax(0,1fr)]">
              {STACK.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="py-2 font-semibold">{k}</dt>
                  <dd className="m-0 pb-2 font-serif text-[17px] leading-snug text-muted md:pt-2">{v}</dd>
                </div>
              ))}
            </dl>
          </Fold>
        </section>

        <section aria-labelledby="who" className="pb-16 pt-14">
          <h2 id="who" className={`${H2} mb-5`}>
            Who it is for, and who made it
          </h2>
          <p className={PROSE}>Meant for peer reviewers, PhD students writing a literature review, and authors about to submit.</p>
          <p className={`${PROSE} mb-7 mt-4`}>
            Michael Nguyen built the paper tower and its pipeline. {LIVE_CREDIT.name} {LIVE_CREDIT.what}. Made for SlayHacks 2026. The code is public at{" "}
            <a href={REPO_URL} className="text-accent">
              github.com/michvinh-7/topple
            </a>
            .
          </p>
          <Link href="/check" className={btnPrimary}>
            Check a paper
          </Link>
        </section>

        <footer className="flex flex-wrap justify-between gap-4 border-0 border-t border-solid border-line py-8 text-[13px] text-muted">
          <span>Built for SlayHacks 2026</span>
          <p className="m-0">Scores test the paper&apos;s sources, not its own experiments.</p>
        </footer>
      </div>
    </main>
  );
}

export default function EvidencePage() {
  return <EvidenceView summary={loadEvalSummary()} />;
}
