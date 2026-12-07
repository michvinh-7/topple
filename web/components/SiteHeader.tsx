import Link from "next/link";
import { WORDMARK } from "../lib/site";
import PhoneMenu from "./PhoneMenu";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Topple Live" },
  { href: "/evidence", label: "Evidence" },
];

const MORE = [
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
];

export const btnPrimary =
  "box-border inline-flex min-h-11 items-center justify-center rounded-lg border border-solid border-ink bg-ink px-5 text-[15px] font-semibold text-ground no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const btnSecondary =
  "box-border inline-flex min-h-11 items-center justify-center rounded-lg border border-solid border-line bg-transparent px-5 text-[15px] font-semibold text-ink no-underline hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function Mark() {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28">
      <rect x="0" y="18" width="12" height="8" rx="1" fill="var(--block-holds)" />
      <rect x="14" y="18" width="12" height="8" rx="1" fill="var(--block-fallen)" transform="rotate(8 20 22)" />
      <rect x="4" y="9" width="12" height="8" rx="1" fill="var(--block-wobbling)" transform="rotate(-4 10 13)" />
      <rect x="12" y="0" width="12" height="8" rx="1" fill="var(--block-wobbling)" transform="rotate(7 18 4)" />
    </svg>
  );
}

// Five tabs and the button only fit from lg up; between sm and lg the last two stay behind "More".
const tab = "hidden min-h-11 items-center font-medium text-ink no-underline hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** `showCheck` is off on the check page itself. */
export default function SiteHeader({ showCheck = true }: { showCheck?: boolean }) {
  const phoneLinks = [...(showCheck ? [{ href: "/check", label: "Check a paper" }] : []), ...NAV, ...MORE];
  return (
    <header className="flex items-center justify-between gap-3 border-0 border-b border-solid border-line py-3.5 sm:flex-wrap sm:gap-4">
      <Link href="/" className="flex min-h-11 items-center gap-3 text-ink no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <Mark />
        <span className="text-xl font-extrabold [font-stretch:118%]">{WORDMARK}</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-x-2 sm:flex-wrap sm:gap-x-4 sm:gap-y-2 md:gap-x-7">
        {NAV.map((n) => (
          <a key={n.href} href={n.href} className={`${tab} sm:inline-flex`}>
            {n.label}
          </a>
        ))}
        {MORE.map((n) => (
          <a key={n.href} href={n.href} className={`${tab} lg:inline-flex`}>
            {n.label}
          </a>
        ))}
        <PhoneMenu links={MORE} label="More" id="more-menu" className="max-sm:hidden lg:hidden" plain />
        <PhoneMenu links={phoneLinks} label="Menu" id="phone-menu" className="sm:hidden" />
        <ThemeToggle />
        {/* Phones get it in the menu. */}
        {showCheck && (
          <Link href="/check" className={`${btnPrimary} px-5 max-sm:hidden`}>
            Check a paper
          </Link>
        )}
      </nav>
    </header>
  );
}
