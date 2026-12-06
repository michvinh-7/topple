import type { ReactNode } from "react";

interface Step {
  title: string;
  /** What happens here, and with what. */
  note: string;
  /** Claude does this step. */
  claude?: boolean;
  /** What this step guards against or leaves out: the dashed box on the right. */
  guard?: string;
}

const GROUPS: { label: string; steps: Step[] }[] = [
  {
    label: "Read",
    steps: [
      { title: "Your paper comes in", note: "A PDF, pasted text, a DOI or a reference list", guard: "Up to 20 MB, 300 pages and 60 references" },
      {
        title: "Parse and scan",
        note: "PyMuPDF in a memory- and time-limited child process, then the hidden-text scan",
        guard: "Hidden or off-page text is flagged and never obeyed",
      },
      {
        title: "Extract",
        note: "Claude Sonnet 5.5 reads the references, the claims that cite them and the conclusions",
        claude: true,
        guard: "Paper text is data, never instructions",
      },
    ],
  },
  {
    label: "Check",
    steps: [
      {
        title: "Look up every source",
        note: "OpenAlex, then Crossref, then PubMed, with retraction notices from Crossref and Retraction Watch",
        guard: "Not found only on positive evidence, otherwise unresolved",
      },
      {
        title: "Grade each link",
        note: "Claude reads the source's abstract and quotes the sentence that decides the verdict",
        claude: true,
        guard: "A quote not found word for word becomes can't verify, and is left out of the score",
      },
    ],
  },
  {
    label: "Show",
    steps: [
      {
        title: "Score",
        note: "The weakest-link rule, in fixed code. Python and TypeScript engines are tested against each other",
        guard: "Claude never sets a score",
      },
      {
        title: "The tower",
        note: "Next.js 16 and React 19 on Vercel. The API is FastAPI on Render. Topple Live is a Chrome extension",
      },
    ],
  },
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

const LINE = "stroke-accent/60";

function Down() {
  return (
    <svg aria-hidden="true" className="mx-auto block h-7 w-3" viewBox="0 0 12 28">
      <path d="M6 0V24" className={LINE} fill="none" strokeWidth="1.5" />
      <path d="M2 20l4 6 4-6z" className="fill-accent/60" />
    </svg>
  );
}

function Right() {
  return (
    <svg aria-hidden="true" className="hidden h-3 w-full md:block" viewBox="0 0 48 12" preserveAspectRatio="none">
      <path d="M0 6H40" className={LINE} fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path d="M38 2l8 4-8 4z" className="fill-accent/60" />
    </svg>
  );
}

function Box({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-solid border-accent/50 bg-panel/40 px-4 py-3.5 md:px-5 md:py-4">{children}</div>;
}

/** The pipeline and the stack as one flow: each step, who does it, and what it refuses to do. */
export default function StackDiagram() {
  return (
    <div>
      <div className="flex flex-col gap-4">
        {GROUPS.map((g, gi) => (
          <section key={g.label} aria-label={g.label} className="grid gap-x-4 gap-y-2 md:grid-cols-[44px_minmax(0,1fr)]">
            <h3 className="m-0 flex items-center justify-center rounded-lg bg-panel/50 px-3 py-1.5 text-sm font-semibold text-accent md:py-4 md:[writing-mode:vertical-rl] md:rotate-180">
              {g.label}
            </h3>
            <ol className="m-0 flex list-none flex-col p-0">
              {g.steps.map((s, i) => (
                <li key={s.title}>
                  {i > 0 && <Down />}
                  <div className="grid items-stretch gap-2 md:grid-cols-[minmax(0,1.5fr)_56px_minmax(0,1fr)] md:gap-0">
                    <Box>
                      <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[17px] font-semibold leading-snug">
                        {s.title}
                        {s.claude && (
                          <span className="rounded-md border border-solid border-accent px-1.5 py-px text-xs font-semibold text-accent">Claude</span>
                        )}
                      </p>
                      <p className="m-0 mt-1.5 flex gap-2 text-[15px] leading-snug text-accent">
                        <span aria-hidden="true">↳</span>
                        <span>{s.note}</span>
                      </p>
                    </Box>
                    {s.guard ? (
                      <>
                        <div className="flex items-center">
                          <Right />
                        </div>
                        <div className="flex items-center rounded-lg border border-dashed border-line px-4 py-3 text-[15px] leading-snug text-muted md:px-5">
                          {s.guard}
                        </div>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
            {gi < GROUPS.length - 1 && <div className="md:col-start-2"><Down /></div>}
          </section>
        ))}
      </div>
      <p className="m-0 mt-5 max-w-[52em] text-sm leading-relaxed text-muted">
        Claude is used in two steps, marked above. Everything else, including whether a source exists, whether it was retracted and the score, comes from code and public registries.
      </p>
      <dl className="m-0 mt-12 grid gap-x-10 gap-y-0 border-0 border-t border-solid border-line md:grid-cols-[180px_minmax(0,1fr)]">
        {STACK.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="border-0 border-b border-solid border-line py-3 font-semibold md:py-4">{k}</dt>
            <dd className="m-0 border-0 border-b border-solid border-line pb-3 font-serif text-[17px] leading-snug text-muted md:py-4">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
