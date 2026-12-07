"use client";

import { useEffect, useRef, useState } from "react";

const link =
  "flex min-h-11 items-center px-4 font-medium text-ink no-underline hover:text-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

/** Links behind one button: every page on phones ("Menu"), the occasional ones on wider screens ("More"). */
export default function PhoneMenu({
  links,
  label,
  id,
  className,
  plain = false,
}: {
  links: { href: string; label: string }[];
  label: string;
  id: string;
  className: string;
  /** A text button that sits among the nav links. */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`box-border inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-transparent font-[inherit] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${plain ? "border-0 p-0 font-medium hover:text-accent" : "border border-solid border-line px-4 text-[15px] font-semibold"}`}
      >
        {label}
      </button>
      {open && (
        <ul
          id={id}
          className="absolute right-0 top-full z-20 m-0 mt-2 flex min-w-48 list-none flex-col rounded-lg border border-solid border-line bg-stage p-1 shadow-lg"
        >
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className={link} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
