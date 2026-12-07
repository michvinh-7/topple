/**
 * A made-up check that plays once on load: each claim lights up in its verdict's colour as its card slides in.
 * Pure CSS, so the finished picture is what shows without motion or scripting.
 */
const CLAIMS = [
  { tone: "holds", verdict: "Supported", text: "A short nap can help people remember a word list.", why: "Its source backs it up." },
  { tone: "wobbling", verdict: "Shaky", text: "Walking with a group lifts mood in most older adults.", why: "The source only partly matches." },
  { tone: "fallen", verdict: "Unsupported", text: "A screen filter doubles the time spent in deep sleep.", why: "The study it cites was retracted." },
];

const delay = (i: number) => ({ animationDelay: `${0.5 + i * 0.9}s` });

export default function LiveDemo() {
  return (
    <figure aria-label="An invented sample check" className="m-0 flex min-w-0 flex-col gap-3 rounded-lg border border-solid border-line bg-panel/50 p-4">
      <p className="m-0 font-serif text-[17px] leading-[1.9]">
        {CLAIMS.map((c, i) => (
          <span key={c.tone}>
            <mark data-verdict={c.tone} className="demo-mark box-decoration-clone rounded-[2px] px-0.5 text-inherit" style={{ ["--mark" as string]: `var(--block-${c.tone})`, ...delay(i) }}>
              {c.text}
            </mark>{" "}
          </span>
        ))}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {CLAIMS.map((c, i) => (
          <li key={c.tone} className="demo-card rounded-[4px] border-0 border-l-4 border-solid bg-stage px-3 py-2 text-sm" style={{ borderColor: `var(--block-${c.tone})`, ...delay(i) }}>
            <strong>{c.verdict}</strong>
            <span className="text-muted"> · {c.why}</span>
          </li>
        ))}
      </ul>
      <figcaption className="text-xs text-muted">An invented sample to show the idea, not a live check.</figcaption>
    </figure>
  );
}
