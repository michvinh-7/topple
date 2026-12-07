import SideRail from "./SideRail";

interface Step {
  group: "Read" | "Check" | "Show";
  title: string;
  note: string;
  /** What this step guards against or leaves out. */
  guard: string;
  claude?: boolean;
}

const STEPS: Step[] = [
  { group: "Read", title: "Your paper comes in", note: "A PDF, pasted text, a DOI or a reference list", guard: "Up to 20 MB, 300 pages and 60 references" },
  { group: "Read", title: "Parse and scan", note: "PyMuPDF in a limited child process, then the hidden-text scan", guard: "Hidden text is flagged and never obeyed" },
  { group: "Read", title: "Extract", note: "Claude reads the references, claims and conclusions", guard: "Paper text is data, never instructions", claude: true },
  { group: "Check", title: "Look up every source", note: "OpenAlex, Crossref, PubMed, with retraction notices", guard: "Not found only on positive evidence" },
  { group: "Check", title: "Grade each link", note: "Claude reads the abstract and quotes the deciding sentence", guard: "No word-for-word quote, no verdict", claude: true },
  { group: "Show", title: "Score", note: "The weakest-link rule, in fixed code", guard: "Claude never sets a score" },
  { group: "Show", title: "The tower", note: "Next.js on Vercel, FastAPI on Render, a Chrome extension", guard: "Every change you make is logged" },
];

/** The pipeline as one strip: each step, who does it, and what it refuses to do. */
export default function PipelineSteps() {
  return (
    <SideRail
      label="Pipeline steps"
      ordered
      buttons={["Earlier steps", "Later steps"]}
      className="gap-7"
      heading={
        <>
          <h2 id="built" className="m-0 text-[clamp(30px,3.4vw,40px)] font-light leading-[1.05] tracking-[-0.025em]">
            How it is built
          </h2>
          <p className="m-0 mt-2.5 text-muted">Swipe or use the arrows. Claude works in two of seven steps.</p>
        </>
      }
    >
      {STEPS.map((s, i) => (
        <li key={s.title} className="relative flex flex-[0_0_min(272px,82%)] snap-start flex-col gap-2.5">
          <p className="m-0 text-sm font-semibold text-accent">
            {s.group} · step {i + 1} of {STEPS.length}
          </p>
          <div className={`box-border min-h-[140px] rounded border border-solid bg-panel p-[18px] ${s.claude ? "border-accent" : "border-line"}`}>
            <p className="m-0 flex flex-wrap items-center gap-2.5 text-[19px] font-semibold">
              {s.title}
              {s.claude && <span className="rounded-[3px] border border-solid border-accent px-1.5 py-px text-xs text-accent">Claude</span>}
            </p>
            <p className="m-0 mt-2.5 text-[15px] leading-snug text-muted">{s.note}</p>
          </div>
          <p className="m-0 box-border min-h-[72px] rounded border border-dashed border-band-line px-[18px] py-3.5 text-[15px] leading-snug text-muted">{s.guard}</p>
          {i < STEPS.length - 1 && (
            <span aria-hidden="true" className="absolute -right-6 top-[92px] text-xl text-accent">
              →
            </span>
          )}
        </li>
      ))}
    </SideRail>
  );
}
