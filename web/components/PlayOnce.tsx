"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Marks its content `data-play` the first time it scrolls into view. The content is complete without it. */
export default function PlayOnce({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      setPlay(true);
      seen.disconnect();
    }, { threshold: 0.4 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={ref} data-play={play || undefined}>
      {children}
    </div>
  );
}
