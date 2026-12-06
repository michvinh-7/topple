import type { Graph } from "@topple/core";
import { DEMO_PAPER, SECOND_PAPER } from "../lib/site";
import demoJson from "../public/papers/demo.json";
import secondJson from "../public/papers/hcq.json";
import Examples from "../components/Examples";
import Hero from "../components/Hero";
import HeroNumbers from "../components/HeroNumbers";
import { loadEvalSummary } from "../lib/evalSummary";
import { PAGE, RULED, RULED_ITEM } from "../lib/styles";
import HomeUpload from "../components/HomeUpload";
import SiteHeader from "../components/SiteHeader";
import TowerGuide from "../components/TowerGuide";

/** A shipped example: its saved run and the words around it. */
function example(graph: Graph, paper: typeof SECOND_PAPER) {
  const title = typeof graph.paper.title === "string" ? graph.paper.title : "Untitled paper";
  return {
    tab: paper.tab,
    graph,
    headline: paper.finding,
    caption: (
      <>
        Real Topple run:{" "}
        <a href={paper.url} className="text-accent">
          {title}
        </a>{" "}
        ({paper.credit},{" "}
        <a href={paper.license.url} className="text-accent">
          {paper.license.name}
        </a>
        ). {paper.note} {paper.checked}
      </>
    ),
  };
}

const EXAMPLES = [example(demoJson as Graph, DEMO_PAPER), example(secondJson as Graph, SECOND_PAPER)];

const STEPS = [
  { title: "Read the paper", body: "Upload a PDF. We find the claims, the conclusions and every cited source, and flag hidden text." },
  { title: "Check every source", body: "Each reference is looked up in public registries and checked for retractions and corrections." },
  {
    title: "Make Claude show its evidence",
    body: "A verdict only stands if its quote appears word for word in the source. Otherwise it says \"can't verify\".",
  },
];

export default async function Home() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  return (
    <main>
      <div className={PAGE}>
        <SiteHeader showCheck={false} />
        <Hero />
      </div>
      {/* The stage is a full-width band: the tower is what the page is about. */}
      <section id="demo" className="scroll-mt-6 border-0 border-y border-solid border-line bg-stage pb-4 pt-8">
        <div className={PAGE}>
          <Examples examples={EXAMPLES} />
        </div>
      </section>
      <HeroNumbers summary={loadEvalSummary()} />
      <div className={PAGE}>
        <p className="m-0 pt-8 text-[15px] text-muted">
          Checking text as you read or write it? Try{" "}
          <a href="/live" className="text-accent">
            Topple Live, the Chrome extension
          </a>
          .
        </p>
        <section id="how" className="scroll-mt-6 pt-20 md:pt-28">
          <h2 className="m-0 mb-10 text-[clamp(36px,5vw,64px)] font-light leading-none tracking-[-0.025em] [font-stretch:100%]">How it works</h2>
          <ol className={RULED}>
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className={`${RULED_ITEM} how-row grid grid-cols-[48px_minmax(0,1fr)] gap-x-5 gap-y-2 py-7 md:grid-cols-[110px_minmax(0,1fr)_minmax(0,1.2fr)] md:items-baseline md:py-9`}
              >
                <span aria-hidden="true" className="text-[clamp(36px,4.6vw,60px)] font-extralight leading-none text-accent [font-stretch:112%]">{i + 1}</span>
                <h3 className="m-0 text-[clamp(20px,2vw,26px)] font-semibold leading-tight">{s.title}</h3>
                <p className="m-0 col-start-2 max-w-[36em] font-serif text-lg leading-relaxed text-muted md:col-start-3">{s.body}</p>
              </li>
            ))}
          </ol>
          <details className="mt-10">
            <summary className="min-h-11 cursor-pointer text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <h3 className="m-0 inline text-lg">What you can do in the tower</h3>
            </summary>
            <TowerGuide />
          </details>
        </section>
      </div>
      <section id="check" className="mt-24 scroll-mt-6 border-0 border-t border-solid border-line bg-stage py-16 md:mt-32 md:py-24">
        <div className={PAGE}>
          <h2 className="m-0 mb-10 text-[clamp(32px,4.6vw,64px)] font-extrabold leading-none tracking-[-0.025em] [font-stretch:114%]">Check your own paper</h2>
          {apiUrl ? <HomeUpload apiUrl={apiUrl} /> : <p className="m-0">Uploads open when the pipeline is live</p>}
        </div>
      </section>
      <div className={PAGE}>
        <footer id="trust" className="flex scroll-mt-6 flex-wrap justify-between gap-4 py-8 text-[13px] text-muted">
          <span>Built for SlayHacks 2026</span>
          <p className="m-0">Scores test the paper&apos;s sources, not its own experiments.</p>
        </footer>
      </div>
    </main>
  );
}
