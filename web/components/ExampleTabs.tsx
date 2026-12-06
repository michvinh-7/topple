import { useEffect, useRef } from "react";

const tab =
  "inline-flex min-h-11 items-center rounded-t-lg border border-b-0 border-solid px-3 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:px-2.5 max-sm:text-[13px] sm:px-4";
const on = "border-line bg-stage text-ink";
const off = "border-transparent bg-transparent text-muted hover:border-line hover:text-ink";

/** The example papers as toggle buttons, then (on wider screens) a link styled the same to the upload section. */
export default function ExampleTabs({
  names,
  selected,
  takeFocus,
  onSelect,
}: {
  names: string[];
  selected: number;
  takeFocus: boolean;
  onSelect(index: number): void;
}) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocus) current.current?.focus({ preventScroll: true });
  }, [takeFocus]);
  return (
    <nav aria-label="Example papers" className="flex flex-wrap gap-1">
      {names.map((name, i) => (
        <button
          key={name}
          ref={i === selected ? current : undefined}
          type="button"
          aria-pressed={i === selected}
          onClick={() => i !== selected && onSelect(i)}
          className={`${tab} cursor-pointer ${i === selected ? on : off}`}
        >
          {name}
        </button>
      ))}
      {/* No room for a third tab on a phone, where the header and hero already link there. */}
      <a href="#check" className={`${tab} ${off} max-sm:hidden`}>
        Your paper
      </a>
    </nav>
  );
}
