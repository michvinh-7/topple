import type { Metadata } from "next";
import HomeUpload from "../../components/HomeUpload";
import SiteHeader from "../../components/SiteHeader";
import { PAGE, RULED, RULED_ITEM } from "../../lib/styles";
import { STEPS } from "../../lib/steps";

export const metadata: Metadata = { title: "Check your own paper · Topple" };

export default function CheckPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  return (
    <main>
      <div className={PAGE}>
        <SiteHeader showCheck={false} />
        <section className="pb-12 pt-10 md:pb-14">
          <h1 className="rise m-0 text-[clamp(26px,6vw,80px)] leading-[0.98] tracking-[-0.035em]">
            <span className="block whitespace-nowrap font-light text-muted [font-stretch:100%]">Check your</span>
            <span className="block whitespace-nowrap font-extrabold [font-stretch:116%]">own paper.</span>
          </h1>
          <p className="rise rise-late m-0 mt-6 max-w-[32em] font-serif text-[clamp(17px,1.6vw,20px)] leading-[1.55] text-muted">
            Upload a PDF, or paste text, a DOI or a reference list. Topple builds the tower for it.
          </p>
          <p className="m-0 mt-3 max-w-[40em] text-[15px] text-muted">
            Works best on papers that cite journal articles. Web pages, and many books and reports, will show as grey.
          </p>
        </section>
      </div>
      <section className="border-0 border-y border-solid border-line bg-stage py-14 md:py-16">
        <div className={PAGE}>
          {apiUrl ? <HomeUpload apiUrl={apiUrl} /> : <p className="m-0">Uploads open when the pipeline is live</p>}
        </div>
      </section>
      <div className={`${PAGE} pb-8`}>
        <section aria-labelledby="next" className="pt-20 md:pt-24">
          <h2 id="next" className="m-0 mb-10 text-[clamp(30px,3.6vw,48px)] font-light leading-[1.05] tracking-[-0.025em] [font-stretch:100%]">What happens next</h2>
          <ol className={`${RULED} grid gap-x-10 border-b-0 md:grid-cols-3`}>
            {STEPS.map((s, i) => (
              <li key={s.title} className={`${RULED_ITEM} py-5`}>
                <span aria-hidden="true" className="mb-3 block text-[44px] font-extralight leading-none text-accent [font-stretch:112%]">{i + 1}</span>
                <h3 className="m-0 mb-2 text-xl font-semibold leading-tight">{s.title}</h3>
                <p className="m-0 font-serif text-[17px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
          <p className="m-0 mt-14 max-w-[52em] border-0 border-y border-solid border-line py-5 text-[15px] text-muted">
            PDFs up to 20 MB and 300 pages, 60 references per paper, 3 new papers per visitor per hour.{" "}
            <a href="/evidence" className="text-accent">
              What this does and doesn&apos;t show
            </a>
          </p>
        </section>
        <footer className="flex flex-wrap justify-between gap-4 py-8 text-[13px] text-muted">
          <span>Built for SlayHacks 2026</span>
          <p className="m-0">Scores test the paper&apos;s sources, not its own experiments.</p>
        </footer>
      </div>
    </main>
  );
}
