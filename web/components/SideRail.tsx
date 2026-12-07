"use client";

import { useRef, type ReactNode } from "react";

const BUTTON =
  "h-11 w-11 rounded border border-solid border-band-line bg-transparent p-0 text-xl text-ink hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** A list read side to side: swipe, scroll, focus it and use the arrow keys, or press the buttons when given. */
export default function SideRail({
  label,
  ordered = false,
  heading,
  buttons,
  className,
  children,
}: {
  label: string;
  ordered?: boolean;
  heading: ReactNode;
  /** Names for the back and forward buttons. */
  buttons?: [string, string];
  className?: string;
  children: ReactNode;
}) {
  const rail = useRef<HTMLElement | null>(null);
  const List = ordered ? "ol" : "ul";
  const move = (direction: number) => {
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.current?.scrollBy({ left: direction * 640, behavior: still ? "auto" : "smooth" });
  };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>{heading}</div>
        {buttons && (
          <div className="flex gap-2">
            <button type="button" aria-label={buttons[0]} className={BUTTON} onClick={() => move(-1)}>
              ←
            </button>
            <button type="button" aria-label={buttons[1]} className={BUTTON} onClick={() => move(1)}>
              →
            </button>
          </div>
        )}
      </div>
      <List
        ref={(el: HTMLElement | null) => {
          rail.current = el;
        }}
        tabIndex={0}
        aria-label={label}
        className={`m-0 mt-7 flex list-none snap-x snap-mandatory overflow-x-auto p-0 pb-4 [scrollbar-color:var(--band-line)_transparent] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${className ?? ""}`}
      >
        {children}
      </List>
    </>
  );
}
