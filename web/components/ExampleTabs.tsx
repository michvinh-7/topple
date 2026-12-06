import { useEffect, useRef } from "react";

const tab =
  "inline-flex min-h-11 items-center rounded-none border-0 border-b-2 border-solid bg-transparent px-1 text-sm font-semibold no-underline transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:text-[13px] sm:text-[15px]";
const on = "border-ink text-ink";
const off = "border-transparent text-muted hover:text-ink";

/** The example papers as toggle buttons. The hero's button is the one way to the upload section. */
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
    <nav aria-label="Example papers" className="flex flex-wrap gap-x-5 gap-y-1">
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
    </nav>
  );
}
