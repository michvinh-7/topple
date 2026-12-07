/** Grey rows the shape of a result, so the page holds its place while the list is on its way. */
export default function Placeholders({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} data-testid="placeholder-row" aria-hidden="true" className="flex h-[86px] flex-col justify-center gap-3 rounded-lg border border-solid border-line px-4 motion-safe:animate-pulse">
          <span className="h-3.5 w-3/4 rounded bg-line" />
          <span className="h-3 w-2/5 rounded bg-line/70" />
        </div>
      ))}
    </div>
  );
}
