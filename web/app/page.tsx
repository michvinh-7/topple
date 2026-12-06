import type { Graph } from "@topple/core";
import { DEMO_PAPER, SECOND_PAPER } from "../lib/site";
import demoJson from "../public/papers/demo.json";
import secondJson from "../public/papers/hcq.json";
import Examples from "../components/Examples";
import Hero from "../components/Hero";
import HeroNumbers from "../components/HeroNumbers";
import { loadEvalSummary } from "../lib/evalSummary";
import { PAGE, RULED, RULED_ITEM, SECTION_TITLE, SPLIT } from "../lib/styles";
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
    <main className={PAGE}>
      <SiteHeader showCheck={false} />
      <Hero />
      <section id="demo" className="scroll-mt-6 pb-4">
        <Examples examples={EXAMPLES} />
      </section>
      <HeroNumbers summary={loadEvalSummary()} />
      <p className="m-0 pt-6 text-[15px] text-muted">
        Checking text as you read or write it? Try{" "}
        <a href="/live" className="text-accent">
          Topple Live, the Chrome extension
        </a>
        .
      </p>
      <section id="how" className={`${SPLIT} scroll-mt-6 pt-14`}>
        <h2 className={SECTION_TITLE}>How it works</h2>
        <div>
          <ol className={RULED}>
            {STEPS.map((s, i) => (
              <li key={s.title} className={`${RULED_ITEM} flex gap-5`}>
                <span aria-hidden="true" className="w-6 shrink-0 text-2xl font-bold leading-none text-muted [font-stretch:115%]">{i + 1}</span>
                <div>
                  <h3 className="m-0 mb-1 text-lg">{s.title}</h3>
                  <p className="m-0 max-w-[36em] font-serif leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <details className="mt-10">
            <summary className="min-h-11 cursor-pointer text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <h3 className="m-0 inline text-lg">What you can do in the tower</h3>
            </summary>
            <TowerGuide />
          </details>
        </div>
      </section>
      <section id="check" className={`${SPLIT} scroll-mt-6 py-14`}>
        <h2 className={SECTION_TITLE}>Check your own paper</h2>
        {apiUrl ? <HomeUpload apiUrl={apiUrl} /> : <p className="m-0">Uploads open when the pipeline is live</p>}
      </section>
      <footer id="trust" className="flex scroll-mt-6 flex-wrap justify-between gap-4 border-0 border-t border-solid border-line pb-12 pt-6 text-[13px] text-muted">
        <span>Built for SlayHacks 2026</span>
        <p className="m-0">Scores test the paper&apos;s sources, not its own experiments.</p>
      </footer>
    </main>
  );
}
