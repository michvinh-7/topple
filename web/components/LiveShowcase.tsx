import Image from "next/image";
import Link from "next/link";
import { LIVE_CREDIT, LIVE_DECK_URL, LIVE_ZIP_URL, REPO_URL } from "../lib/site";
import LiveDemo from "./LiveDemo";
import Reveal from "./Reveal";
import { btnPrimary, btnSecondary } from "./SiteHeader";
import { LEDE, RULED_ITEM, SECTION_TITLE } from "../lib/styles";

const STEPS = [
  { title: "Select text", body: "Highlight a paragraph on any page: a ChatGPT answer, a Google Doc, a draft. Or paste it into the side panel." },
  { title: "Right-click, or press the shortcut", body: "Choose “Check claims with Topple”, or press Ctrl+Shift+Y (Cmd+Shift+Y on a Mac)." },
  { title: "Read the side panel", body: "Each claim gets a verdict, its sources, the deciding quote from each abstract, and a mini tower you can pull apart." },
];

const VERDICTS = [
  { name: "Supported", body: "Its sources back it up.", dot: "var(--block-holds)" },
  { name: "Shaky", body: "The evidence is mixed, weak or only partly matches.", dot: "var(--block-wobbling)" },
  { name: "Unsupported", body: "A source it relies on fails it (retracted, missing or contradicting).", dot: "var(--block-fallen)" },
  { name: "Couldn't verify", body: "No source could confirm or deny it from the abstracts available.", dot: "var(--block-unscored)" },
];

export const SHOTS: { src: string; w: number; h: number; alt: string; caption: string; crop?: boolean; place?: string }[] = [
  { src: "/live/page-highlights.png", w: 1240, h: 660, alt: "A ChatGPT answer with each checked claim highlighted green, amber or red.", caption: "Claims are highlighted on the page in their verdict's colour. Your own text boxes are never changed." },
  { src: "/live/side-panel.png", w: 760, h: 3374, alt: "The Topple Live side panel showing three claims: one shaky, one unsupported and one supported, each with a mini tower and its sources.", caption: "The side panel: a verdict per claim, with sources and quotes. Cropped here; it keeps scrolling.", crop: true, place: "lg:row-span-2" },
  { src: "/live/pull-a-source.png", w: 760, h: 1260, alt: "A claim with one of its two sources pulled out: the claim tilts and drops to 0%, and the text says it would go from shaky to unsupported.", caption: "Pull a source out to see whether the claim wobbles or falls without it.", place: "lg:row-span-2" },
  { src: "/live/number-check.png", w: 760, h: 952, alt: "A warning that the figure “45%” isn't in any abstract that backs the claim, so it may be invented or misquoted.", caption: "The number check flags a figure that none of the backing abstracts contain.", place: "lg:col-start-1 lg:row-start-2" },
];

/** From docs/live-eval-plan.md; a test holds the two together. */
const MEASURED = [
  { value: "21 of 30", what: "verdicts matched the human label" },
  { value: "1 of 17", what: "claims not fully backed by their source were called Supported" },
  { value: "0 of 13", what: "backed claims were called Unsupported" },
  { value: "6.2 s", what: "median check; the 95th percentile was 9.7 s" },
];

/** From eval/results-scifact.md and results-scifact-train.md; a test holds them together. */
const SCIFACT = [
  { set: "Dev", correct: "246 of 339", wrongly: "2 of 201", flagged: "51 of 138" },
  { set: "Train", correct: "638 of 919", wrongly: "9 of 549", flagged: "162 of 370" },
];

const BLOCK = "h-2 rounded-[2px]";

/** A small picture for each step. Decoration only: the words beside it say the same. */
const STEP_ART = [
  <span key="select" className="flex w-full max-w-[180px] flex-col gap-1.5">
    <i className={`${BLOCK} w-full bg-line`} />
    <i className={`${BLOCK} art-sweep w-4/5 bg-accent`} />
    <i className={`${BLOCK} w-3/5 bg-line`} />
  </span>,
  <span key="keys" className="flex gap-1.5">
    {["Ctrl", "Shift", "Y"].map((k) => (
      <kbd key={k} className="art-key rounded-[3px] border border-solid border-line bg-stage px-2 py-1 font-mono text-xs">{k}</kbd>
    ))}
  </span>,
  <span key="panel" className="flex w-full max-w-[180px] flex-col gap-1.5">
    {["holds", "wobbling", "fallen"].map((c, i) => (
      <i key={c} className={`${BLOCK} art-sweep`} style={{ background: `var(--block-${c})`, width: `${90 - i * 18}%`, animationDelay: `${0.35 + i * 0.15}s` }} />
    ))}
  </span>,
];

export default function LiveShowcase() {
  return (
    <>
      <section className="grid items-center gap-8 pb-10 pt-6 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <h1 className="m-0 max-w-[900px] text-[clamp(28px,5vw,48px)] font-bold leading-[1.08] tracking-[-0.015em]">
            Topple Live.
            <span className="block">See what each claim stands on.</span>
          </h1>
          <p className={LEDE}>
            A Chrome extension. The web app checks a finished paper; Topple Live checks the text in front of you, wherever you read or write it, with the same registry lookups, retraction checks, word-for-word quotes and weakest-link scoring.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href="#install" className={`${btnPrimary} w-full sm:w-auto`}>
              Install it
            </a>
            {LIVE_DECK_URL && (
              <a href={LIVE_DECK_URL} className={`${btnSecondary} w-full sm:w-auto`}>
                Read the pitch deck (PDF)
              </a>
            )}
          </div>
        </div>
        <LiveDemo />
      </section>

      <section id="how" className="scroll-mt-6 pb-10" aria-labelledby="how-h">
        <h2 id="how-h" className={`${SECTION_TITLE} mb-4`}>How it works</h2>
        <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="row-in flex flex-col rounded-lg border border-solid border-line bg-panel/50 p-4 transition-colors hover:border-accent" style={{ animationDelay: `${i * 0.12}s` }}>
              <span aria-hidden="true" data-step-art="" className="mb-4 flex h-14 items-center">{STEP_ART[i]}</span>
              <h3 className="m-0 mb-1 flex gap-2.5 text-lg">
                <span aria-hidden="true" className="text-muted [font-stretch:115%]">{i + 1}</span>
                <span>{s.title}</span>
              </h3>
              <p className="m-0 font-serif leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pb-10" aria-labelledby="see-h">
        <h2 id="see-h" className={`${SECTION_TITLE} mb-4`}>What it looks like</h2>
        <p role="note" className="m-0 mb-5 rounded-lg border border-solid border-warn bg-warn/10 px-3 py-2 text-sm text-warn">
          These screenshots show the extension&apos;s built-in sample. Its papers and quotes are invented to show the layout. They are not a live check.
        </p>
        {/* Three columns on wide screens: the short first shot and the last share a column, so no shot is left alone on a row. */}
        <Reveal className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
          {SHOTS.map((s) => (
            <figure key={s.src} className={`m-0 flex min-w-0 flex-col gap-2 ${s.place ?? ""}`}>
              <Image src={s.src} width={s.w} height={s.h} alt={s.alt} className={`h-auto w-full rounded-lg border border-solid border-line ${s.crop ? "max-h-[640px] object-cover object-top" : ""}`} />
              <figcaption className="text-sm text-muted">{s.caption}</figcaption>
            </figure>
          ))}
        </Reveal>
      </section>

      <section className="pb-10" aria-labelledby="verdicts-h">
        <h2 id="verdicts-h" className={`${SECTION_TITLE} mb-4`}>What a verdict means</h2>
        <Reveal as="ul" className="m-0 grid list-none gap-x-6 p-0 sm:grid-cols-2">
          {VERDICTS.map((v) => (
            <li key={v.name} className={RULED_ITEM}>
              <p className="m-0 font-semibold">
                <i aria-hidden="true" className="mr-2 inline-block size-[13px] align-[-2px]" style={{ background: v.dot }} />
                {v.name}
              </p>
              <p className="m-0 mt-1 text-sm text-muted">{v.body}</p>
            </li>
          ))}
        </Reveal>
        <div className="mt-5 border-0 border-l-4 border-solid border-danger py-1 pl-4">
          <h3 className="m-0 text-lg">The number check</h3>
          <p className="m-0 mt-1 text-muted">
            If a claim contains a figure, say “45%”, and none of the abstracts backing it contain that figure, the panel warns that the figure may be invented or misquoted.
          </p>
        </div>
        <p className="m-0 mt-4 text-sm text-muted">Topple Live shows what the evidence supports, not whether a claim is true.</p>
      </section>

      <section className="pb-10" aria-labelledby="measured-h">
        <h2 id="measured-h" className={`${SECTION_TITLE} mb-4`}>How well it does so far</h2>
        <Reveal as="ul" className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {MEASURED.map((m) => (
            <li key={m.value} className="rounded-lg border border-solid border-line bg-panel/50 p-4">
              <p className="m-0 text-3xl font-bold tabular-nums leading-none [font-stretch:115%]">{m.value}</p>
              <p className="m-0 mt-2 text-sm leading-snug text-muted">{m.what}</p>
            </li>
          ))}
        </Reveal>
        <p className="m-0 mt-4 max-w-[52em] text-sm text-muted">
          Measured on 5 Dec 2026 on 30 claims that each cite a DOI, labelled by a person. It is a small set, and it may overlap examples the grader was tuned on. Claims with no citation, like much chatbot text, have not been scored yet.
        </p>

        <h3 className="m-0 mb-1 mt-7 text-lg">The grading step alone, on more claims</h3>
        <p className="m-0 mb-3 max-w-[52em] text-sm text-muted">
          Here the grader is handed the right abstract, so this does not test finding a source. The claims come from <a href="https://github.com/allenai/scifact" className="text-accent">SciFact</a>, a public set.
        </p>
        <div className="max-w-[760px] overflow-x-auto">
          <table aria-label="Grading step on SciFact" className="w-full border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="text-muted">
                {["Set", "Same verdict as the label", "Not supported, but called supported", "Supported, but flagged anyway"].map((h) => (
                  <th key={h} scope="col" className="border-0 border-b border-solid border-line py-2 pr-4 align-bottom font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SCIFACT.map((r) => (
                <tr key={r.set}>
                  <th scope="row" className="border-0 border-b border-solid border-line py-2.5 pr-4 font-semibold">{r.set}</th>
                  {[r.correct, r.wrongly, r.flagged].map((v) => (
                    <td key={v} className="border-0 border-b border-solid border-line py-2.5 pr-4">{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 mt-3 max-w-[52em] text-sm text-muted">
          Claude Sonnet 5.5, December 2026. SciFact has no “partly” label, so a partly verdict counts as a mismatch. It has been public since 2020, so the model may have seen it in training. Topple Live uses the same grader with one rule about percentages turned off, which can change some contradicted verdicts.
        </p>
      </section>

      <section id="install" className="scroll-mt-6 pb-10" aria-labelledby="install-h">
        <h2 id="install-h" className={`${SECTION_TITLE} mb-4`}>Install it</h2>
        <p className="m-0 mb-3 text-muted">It isn&apos;t on the Chrome Web Store yet, so you load it yourself. It takes a minute and needs no coding:</p>
        <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            <a href={LIVE_ZIP_URL} download className="font-semibold text-accent">Download Topple Live (zip)</a> and unzip it. You get a folder called <code className="font-mono text-sm">topple-live</code>.
          </li>
          <li>
            In Chrome (or Edge or Brave), open <code className="font-mono text-sm">chrome://extensions</code> and turn on Developer mode.
          </li>
          <li>
            Choose Load unpacked and pick the <code className="font-mono text-sm">topple-live</code> folder.
          </li>
          <li>Select some text on any page, right-click, and choose Check claims with Topple. Or open the side panel and choose Try a sample to see a check first.</li>
        </ol>
        <p className="m-0 mt-4 text-sm text-muted">
          It sends the text you check to the public Topple server, which passes it to Claude and to scholarly databases, and keeps no copy. To use your own server or your own Anthropic or Gemini key, open the extension&apos;s Settings. Developers can build it from <a href={REPO_URL} className="text-accent">the repository</a> instead. Checks are limited to 30 an hour per visitor.
        </p>
      </section>

      <footer className="flex flex-wrap justify-between gap-4 border-0 border-t border-solid border-line pb-12 pt-6 text-[13px] text-muted">
        <p className="m-0">
          {LIVE_CREDIT.name} {LIVE_CREDIT.what}.
        </p>
        <Link href="/" className="text-accent">
          Back to the paper tower
        </Link>
      </footer>
    </>
  );
}
