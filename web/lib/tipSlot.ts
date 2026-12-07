import { createContext } from "react";

/** Where a block's words go instead of floating over the tower: a free row the stage keeps above it, if it has one. */
export const TipSlot = createContext<HTMLElement | null>(null);

/** The row is only beside "How to read this tower" from this width up, and only useful while it is on screen. */
export const slotUsable = (slot: HTMLElement | null): boolean =>
  slot !== null &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(min-width: 1024px)").matches &&
  slot.getBoundingClientRect().top >= 0;
