import { DEMO_VIDEO_URL, TAGLINE } from "../lib/site";
import { btnPrimary, btnSecondary } from "./SiteHeader";

/** Kept short on purpose: the tower below it has to be on the first screen. */
export default function Hero() {
  return (
    <section className="py-3">
      <h1 className="rise m-0 text-[clamp(28px,min(4.2vw,5.4vh),54px)] max-lg:text-[clamp(28px,6.4vw,48px)] leading-[1.02] tracking-[-0.03em]">
        <span className="block font-light text-muted [font-stretch:100%] lg:mr-[0.28em] lg:inline">Pull a bad source.</span>
        <span className="block font-extrabold [font-stretch:114%] lg:inline">Watch what falls.</span>
      </h1>
      <p className="rise rise-late m-0 mt-2 max-w-[48em] font-serif text-[17px] leading-normal text-muted">{TAGLINE}</p>
      {/* Wider screens already have "Check a paper" in the header. */}
      <div className={`mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap ${DEMO_VIDEO_URL ? "" : "sm:hidden"}`}>
        <a href="/check" className={`${btnPrimary} w-full sm:hidden`}>
          Check your paper
        </a>
        {DEMO_VIDEO_URL && (
          <a href={DEMO_VIDEO_URL} className={`${btnSecondary} w-full sm:w-auto`}>
            Watch the demo
          </a>
        )}
      </div>
    </section>
  );
}
