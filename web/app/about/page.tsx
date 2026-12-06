import type { Metadata } from "next";
import Link from "next/link";
import HeroNumbers from "../../components/HeroNumbers";
import SiteHeader, { btnPrimary, btnSecondary } from "../../components/SiteHeader";
import StackDiagram from "../../components/StackDiagram";
import { loadEvalSummary } from "../../lib/evalSummary";
import { LIVE_CREDIT, REPO_URL, TAGLINE } from "../../lib/site";
import { LEDE, PAGE, RULED, RULED_ITEM } from "../../lib/styles";

export const metadata: Metadata = { title: "About · Topple" };

const H2 = "m-0 text-[clamp(30px,3.6vw,48px)] font-light leading-[1.05] tracking-[-0.025em] [font-stretch:100%]";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-12 gap-y-6 pt-20 md:grid-cols-[280px_minmax(0,1fr)] md:pt-24">
      <h2 id={id} className={H2}>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function Item({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className={RULED_ITEM}>
      <p className="m-0 text-[19px] font-semibold leading-snug">{title}</p>
      <p className="m-0 mt-2 max-w-[38em] font-serif text-lg leading-relaxed text-muted">{children}</p>
    </li>
  );
}

export default function AboutPage() {
  return (
    <main>
      <div className={PAGE}>
        <SiteHeader />
        <section className="pb-14 pt-10 md:pb-16">
          <h1 className="rise m-0 text-[clamp(26px,6vw,80px)] leading-[0.98] tracking-[-0.035em]">
            <span className="block whitespace-nowrap font-light text-muted [font-stretch:100%]">Pull a bad source.</span>
            <span className="block whitespace-nowrap font-extrabold [font-stretch:116%]">Watch what falls.</span>
          </h1>
          <p className={`${LEDE} rise rise-late mt-7`}>{TAGLINE}</p>
        </section>
      </div>

      <div className={PAGE}>
        <Section id="why" title="Why it exists">
          <p className="m-0 max-w-[38em] font-serif text-lg leading-relaxed text-muted">
            A paper&apos;s conclusions rest on claims, and those claims rest on the sources they cite. When one of those sources is retracted, or never said what it is cited for, a reader has no quick way to see which conclusions depended on it. Topple draws that dependency as a tower and lets you pull a source out to watch what falls.
          </p>
          <p className="m-0 mt-5 max-w-[38em] font-serif text-lg leading-relaxed text-muted">
            It checks a paper&apos;s <strong className="text-ink">sources</strong>, not its own experiments, and only the sources it can find in research databases.
          </p>
        </Section>

        <Section id="new" title="What is different">
          <ul className={RULED}>
            <Item title="Dependencies you can pull on">
              Sources sit at the bottom, the claims that cite them in the middle and the conclusions on top. Pull a source and every block that rested on it wobbles or falls, so you see what a retraction costs the paper.
            </Item>
            <Item title="A verdict has to show its quote">
              Claude grades each source from its abstract, and any verdict other than &quot;can&apos;t verify&quot; needs a quote that appears word for word. Code checks that, not Claude. When it is torn, the grader picks the weaker verdict.
            </Item>
            <Item title="Argue this">
              Disagree with a verdict? Say what you think the source shows. Topple re-reads the abstract with your reasoning, and the verdict moves only if a quote backs it. Insisting changes nothing.
            </Item>
            <Item title="Topple Live">
              A Chrome extension that checks claims in any text you select against published abstracts, with the deciding quote and a small tower for each claim.
            </Item>
          </ul>
        </Section>

        <Section id="built" title="How it is built">
          <StackDiagram />
        </Section>
      </div>

      <div className="mt-20 md:mt-24">
        <HeroNumbers summary={loadEvalSummary()} />
      </div>

      <div className={PAGE}>
        <Section id="claude" title="Where Claude is, and is not">
          <ul className={RULED}>
            <Item title="Claude reads and grades">It extracts the references, claims and conclusions, and grades whether each cited abstract supports its claim.</Item>
            <Item title="Code decides the rest">Registries say whether a source exists and whether it was retracted. Fixed code sets the score. The browser and the server give identical results.</Item>
            <Item title="Paper text is data">White, tiny or off-page text is flagged on the paper&apos;s foundation and never changes a score.</Item>
            <Item title="The limits are stated">
              Grading uses abstracts, web pages are not checked, and missing evidence is left out of the score rather than counted against anyone. <Link href="/trust" className="text-accent">What this does and doesn&apos;t show</Link>
            </Item>
          </ul>
        </Section>

        <Section id="for" title="Who it is for">
          <p className="m-0 max-w-[38em] font-serif text-lg leading-relaxed text-muted">
            Researchers first: peer reviewers, PhD students writing a literature review, authors about to submit and systematic reviewers. Then science journalists, students and librarians teaching source evaluation. Those are our hypotheses from how people check sources. Nobody outside the team has used Topple on their own work yet.
          </p>
        </Section>

        <Section id="who" title="Who made it">
          <p className="m-0 max-w-[38em] font-serif text-lg leading-relaxed text-muted">
            Michael Nguyen built the paper tower and its pipeline. {LIVE_CREDIT.name} {LIVE_CREDIT.what}. Made for SlayHacks 2026. The code is public at{" "}
            <a href={REPO_URL} className="text-accent">
              github.com/michvinh-7/topple
            </a>
            .
          </p>
        </Section>
      </div>

      <section className="mt-24 border-0 border-t border-solid border-line bg-stage py-16 md:mt-32 md:py-20">
        <div className={PAGE}>
          <h2 className="m-0 mb-7 text-[clamp(32px,4.6vw,64px)] font-extrabold leading-none tracking-[-0.025em] [font-stretch:114%]">Try it on a paper</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/check" className={btnPrimary}>
              Check a paper
            </Link>
            <Link href="/#demo" className={btnSecondary}>
              See the demo
            </Link>
          </div>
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
