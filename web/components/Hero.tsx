import { DEMO_VIDEO_URL, TAGLINE } from "../lib/site";
import { LEDE } from "../lib/styles";
import { btnPrimary, btnSecondary } from "./SiteHeader";

export default function Hero() {
  return (
    <section className="pb-8 pt-6 sm:pt-8 md:pb-10">
      <h1 className="rise m-0 text-[clamp(24px,6.9vw,92px)] leading-[0.96] tracking-[-0.035em]">
        <span className="block whitespace-nowrap font-light text-muted [font-stretch:100%]">Read the paper.</span>
        <span className="block whitespace-nowrap font-extrabold [font-stretch:116%]">Check the foundation.</span>
      </h1>
      <div className="rise rise-late mt-7 grid gap-5 min-[960px]:grid-cols-[minmax(0,1fr)_auto] min-[960px]:items-end min-[960px]:gap-16">
        <p className={LEDE}>{TAGLINE}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a href="#check" className={`${btnPrimary} w-full sm:w-auto`}>
            Check your paper
          </a>
          {DEMO_VIDEO_URL && (
            <a href={DEMO_VIDEO_URL} className={`${btnSecondary} w-full sm:w-auto`}>
              Watch the demo
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
