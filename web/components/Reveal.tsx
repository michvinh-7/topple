"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

/**
 * Brings its children in one after another when scrolled to. Only what starts below the screen is ever held back,
 * so nothing the reader can already see blinks, and without scripting everything is simply there.
 */
export default function Reveal({ as: Tag = "div", className, children, ...rest }: { as?: ElementType; className?: string; children: ReactNode; "aria-label"?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<"waiting" | "shown">();
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || el.getBoundingClientRect().top < window.innerHeight) return;
    setStage("waiting"); // the position is only known after mounting
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setStage("shown");
        seen.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={className} data-reveal={stage} {...rest}>
      {children}
    </Tag>
  );
}
