const hatch = "repeating-linear-gradient(135deg, var(--block-unscored-stripe) 0 3px, var(--block-unscored) 3px 6px)";

export const LEGEND_STATES: { label: string; bg: string; dashed?: boolean; meaning?: string }[] = [
  { label: "Holds", bg: "var(--block-holds)" },
  { label: "Dashed: retraction not checked", bg: "var(--block-holds)", dashed: true },
  { label: "Wobbling", bg: "var(--block-wobbling)", meaning: "a source is weak or only partly backs it" },
  { label: "Magnifier: read the sources together", bg: "var(--block-wobbling)" },
  { label: "Fallen, retracted or not found", bg: "var(--block-fallen)", meaning: "or a source says otherwise" },
  { label: "Couldn't verify", bg: "var(--block-unverified)", meaning: "the abstract couldn't confirm it" },
  { label: "Not checked or not scored", bg: hatch },
  { label: "The paper's own data", bg: "var(--block-own)" },
];

export function Swatch({ bg, dashed = false }: { bg: string; dashed?: boolean }) {
  const edge = dashed ? { outline: "1.5px dashed var(--text)", outlineOffset: -2 } : undefined;
  return <i aria-hidden="true" className="mr-2 inline-block size-[13px] align-[-2px]" style={{ background: bg, ...edge }} />;
}

export default function Legend({ className = "" }: { className?: string }) {
  return (
    <section aria-label="Legend" className={`min-w-0 flex-1 ${className}`}>
      <p className="m-0 mb-2 text-sm font-bold">Legend</p>
      <ul aria-label="Legend states" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[13.5px]">
        {LEGEND_STATES.map((s) => (
          <li key={s.label}>
            <Swatch bg={s.bg} dashed={s.dashed} />
            {s.label}
          </li>
        ))}
      </ul>
      <p className="m-0 mt-2 hidden text-xs text-muted sm:block">Hover to see what holds a block. Click for the evidence. Double-click to pull it.</p>
    </section>
  );
}
