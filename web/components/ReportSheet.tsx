import { applyOverrides, type BlockResult, type Graph } from "@topple/core";
import { couldNotVerify } from "../lib/couldNotVerify";
import { layoutTower } from "../lib/layout";
import { displayName } from "../lib/names";
import { stateLine, supportsLine, type Headline, type Report, type ReportBlock } from "../lib/report";
import { inkFor, stateStyle } from "../lib/style";

/** Fixed light colours: the PDF is printed paper, whatever theme the page is in. */
const SWATCHES: [string, string, boolean][] = [
  ["Holds", "#4fae7b", false],
  ["Wobbling", "#e0b023", false],
  ["Fallen", "#e5594f", false],
  ["Couldn't verify", "#b79ae8", false],
  ["Not scored", "#b4bccb", true],
  ["The paper's own data", "#8ea3c4", false],
];

const CHAR_W = 6.4;
const fit = (text: string, w: number) => {
  const room = Math.max(3, Math.floor((w - 14) / CHAR_W));
  return text.length <= room ? text : `${text.slice(0, room - 1)}…`;
};

/** The tower as a still picture: every block in its colour, no interaction. */
function TowerPicture({ graph, results }: { graph: Graph; results: Record<string, BlockResult> }) {
  const applied = applyOverrides(graph).graph;
  const nodes = new Map(applied.nodes.map((n) => [n.id, n]));
  const pulled = new Set(graph.pulled ?? []);
  const unverified = couldNotVerify(graph, results);
  const layout = layoutTower(applied, { results });
  const ink = inkFor("light");
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.slab.y}`} width="100%" role="img" aria-label="The evidence tower, conclusions on top, claims in the middle, sources at the bottom" style={{ maxHeight: "11cm" }}>
      <defs>
        <pattern id="report-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#9aa4b6" strokeWidth="3" />
        </pattern>
      </defs>
      {layout.blocks.map((b) => {
        const node = nodes.get(b.id);
        const result = results[b.id];
        if (!node || !result) return null;
        const s = stateStyle(result.state, node.kind ?? undefined, "light", unverified.has(b.id));
        const fallen = result.state === "fallen" || pulled.has(b.id);
        return (
          <g key={b.id} opacity={s.opacity}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill={s.fill} />
            {s.pattern === "hatch" && <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill="url(#report-hatch)" />}
            {fallen && <rect x={b.x + 1} y={b.y + 1} width={b.w - 2} height={b.h - 2} rx={3} fill="none" stroke={ink} strokeWidth={2} />}
            <text x={b.x + 7} y={b.y + b.h / 2 + 4} fontSize={12} fill={ink}>{fit(displayName(node, b.id), b.w - (fallen ? 14 : 0))}</text>
            {fallen && <text x={b.x + b.w - 8} y={b.y + b.h / 2 + 5} fontSize={14} fontWeight={700} textAnchor="end" fill={ink}>✕</text>}
          </g>
        );
      })}
      {layout.overflow && (
        <g>
          <rect x={layout.overflow.x} y={layout.overflow.y} width={layout.overflow.w} height={layout.overflow.h} rx={4} fill="none" stroke="#6b7280" />
          <text x={layout.overflow.x + layout.overflow.w / 2} y={layout.overflow.y + 27} fontSize={13} textAnchor="middle" fill={ink}>{`+${layout.overflow.count} more sources`}</text>
        </g>
      )}
    </svg>
  );
}

function Block({ b, links, number }: { b: ReportBlock; links: boolean; number?: number }) {
  const supports = supportsLine(b.supportsConclusions);
  return (
    <li className="mb-3 list-none break-inside-avoid">
      <p className="m-0 font-semibold">{number ? `${number}. ` : ""}{b.text}</p>
      <p className="m-0 text-[11px] text-neutral-600">
        {stateLine(b)}
        {links && supports ? `. ${supports}` : ""}
      </p>
      {!links && b.becauseOf.length > 0 && <p className="m-0 text-[11px] text-neutral-600">Because of: {b.becauseOf.join("; ")}</p>}
      {links && (
        <ul className="m-0 mt-1 pl-4">
          {b.links.map((l, i) => (
            <li key={i} className="mb-1 list-disc">
              <span className="font-semibold">{l.source}</span>
              {l.flag && <> <Flag>{l.flag}</Flag></>} ({l.role}): {l.verdict ?? "not graded"}
              {l.why ? `. ${l.why}` : ""}
              {l.quote && <q className="mt-0.5 block italic">{l.quote}{l.origin ? ` (from ${l.origin})` : ""}</q>}
              {l.reason && <span className="block">Why: {l.reason}</span>}
              {l.noticeUrl && <span className="block break-all text-[11px]">Notice: {l.noticeUrl}</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** A warning about the source, readable in black and white too. */
function Flag({ children }: { children: string }) {
  const grave = children === "Retracted" || children === "Not found";
  return <strong className={`rounded-sm border border-solid px-1 text-[10px] ${grave ? "border-red-700 text-red-700" : "border-neutral-500 text-neutral-700"}`}>{children.toUpperCase()}</strong>;
}

function FirstThings({ h }: { h: Headline }) {
  return (
    <section aria-label="What to know first" className="mt-3 break-inside-avoid border-0 border-l-4 border-solid border-neutral-800 pl-3">
      <p className="m-0 text-base font-bold">{h.title}</p>
      {h.why.map((w, i) => (
        <div key={i} className="mt-1">
          <p className="m-0"><span className="font-semibold">Why:</span> {w.text}</p>
          {w.claims.map((c) => <p key={c} className="m-0 pl-3">Claim that depends on it: “{c}”</p>)}
          {w.noticeUrl && <p className="m-0 break-all pl-3 text-[11px]">Notice: {w.noticeUrl}</p>}
        </div>
      ))}
      {h.moreWhy > 0 && <p className="m-0 mt-1">And {h.moreWhy} more weak {h.moreWhy === 1 ? "link" : "links"}.</p>}
      {h.checkFirst.length > 0 && (
        <>
          <p className="m-0 mt-2 font-semibold">Check these claims first</p>
          <ol className="m-0 pl-4">{h.checkFirst.map((c, i) => <li key={i}>{c.text}{c.page ? ` (page ${c.page})` : ""}</li>)}</ol>
          {h.moreToCheck > 0 && <p className="m-0">And {h.moreToCheck} more below.</p>}
        </>
      )}
    </section>
  );
}

const H2 = "mb-2 mt-6 break-after-avoid border-0 border-b border-solid border-neutral-300 pb-1 text-base font-bold";

/** The printable report. Mounted on the page only to be saved as a PDF; styles in globals.css hide everything else in print. */
export default function ReportSheet({ report, graph, results }: { report: Report; graph: Graph; results: Record<string, BlockResult> }) {
  return (
    <article id="report-sheet" className="bg-white p-0 font-sans text-[12px] leading-snug text-black">
      <h1 className="m-0 text-xl font-bold [overflow-wrap:anywhere]">{report.title}</h1>
      <p className="m-0 mt-1 text-[11px] text-neutral-600">
        Topple report, exported {report.exportedOn}
        {report.model ? `. Graded with ${report.model}` : ""}
        {report.doi ? `. DOI ${report.doi}` : ""}
      </p>
      {report.integrity && <p className="mt-2 font-semibold">Integrity warning: {report.integrity}</p>}
      {report.whatIf && (
        <p className="mt-3 border border-solid border-neutral-400 p-2 font-semibold">
          What-if: this is not the paper as checked.
          {report.whatIf.pulled.length > 0 && <span className="block font-normal">Pulled: {report.whatIf.pulled.join("; ")}</span>}
          {report.whatIf.effect && <span className="block font-normal">{report.whatIf.effect}</span>}
        </p>
      )}
      {report.headline && <FirstThings h={report.headline} />}
      <ul className="m-0 mt-3 pl-4">{report.summary.filter((s) => !report.headline || !s.endsWith("at risk")).map((s) => <li key={s}>{s}</li>)}</ul>
      <div className="mt-4 break-inside-avoid">
        <TowerPicture graph={graph} results={results} />
        <p className="m-0 mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
          {SWATCHES.map(([label, fill, hatch]) => (
            <span key={label} className="inline-flex items-center gap-1">
              <span style={{ background: hatch ? `repeating-linear-gradient(45deg, ${fill}, ${fill} 2px, #9aa4b6 2px, #9aa4b6 4px)` : fill }} className="inline-block h-2.5 w-2.5 rounded-sm" />
              {label}
            </span>
          ))}
        </p>
        <p className="m-0 mt-1 text-[10px] text-neutral-600">Holds: its sources back it. Wobbling: the support is partial or weak. Fallen: something it depends on is retracted, missing or doesn&apos;t back it.</p>
      </div>
      {report.referencesOnly ? (
        <p className="mt-4">Only the reference list was read, so there are no claims or conclusions to check. Each source was looked up and checked for retraction.</p>
      ) : (
        <>
          <h2 className={H2}>Conclusions</h2>
          {report.conclusions.length === 0 ? <p className="m-0">No conclusions were found in this paper.</p> : <ul className="m-0 p-0">{report.conclusions.map((b, i) => <Block key={b.id} b={b} links={false} number={i + 1} />)}</ul>}
          <h2 className={H2}>Claims and the sources behind them</h2>
          <ul className="m-0 p-0">{report.claims.map((b) => <Block key={b.id} b={b} links />)}</ul>
        </>
      )}
      <h2 className={H2}>Sources</h2>
      <ul className="m-0 p-0">
        {report.sources.map((s, i) => (
          <li key={i} className="mb-2 list-none break-inside-avoid">
            <span className="font-semibold">{s.name}</span>: {s.status === "Retracted" || s.status === "Not found" ? <Flag>{s.status}</Flag> : s.status}
            {s.doi ? `. DOI ${s.doi}` : ""}
            {s.pageUrl && <span className="block break-all text-[11px]">{s.pageUrl}</span>}
            {s.readerLink && <span className="block break-all text-[11px]">Source link added by reader (not verified): {s.readerLink}</span>}
            {s.noticeUrl && <span className="block break-all text-[11px]">Notice: {s.noticeUrl}</span>}
            {s.printed && <span className="block text-[11px] text-neutral-600 [overflow-wrap:anywhere]">As printed: {s.printed}</span>}
            {s.lookupReason && <span className="block text-[11px] text-neutral-600">{s.lookupReason}</span>}
          </li>
        ))}
      </ul>
      <div className={report.changes.length <= 10 ? "break-inside-avoid" : undefined}>
      <h2 className={H2}>Changes made to this tower</h2>
      {report.changes.length === 0 ? <p className="m-0">None</p> : <ul className="m-0 pl-4 font-mono text-[11px]">{report.changes.map((c, i) => <li key={i} className="[overflow-wrap:anywhere]">{c}</li>)}</ul>}
      <h2 className={H2}>Limits</h2>
      <ul className="m-0 pl-4">{report.limits.map((l) => <li key={l}>{l}</li>)}</ul>
      </div>
    </article>
  );
}
