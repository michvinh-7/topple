"""Score the grader on SciFact, a public set of scientific claims paired with abstracts.

    python -m topple_pipeline.scifact --data eval/scifact-data/data --n 150 --seed 0 --dry-run

Each cited abstract goes straight to the grader the product uses, so this measures grading only: no
reference lookup. Download: https://scifact.s3-us-west-2.amazonaws.com/release/latest/data.tar.gz
(see https://github.com/allenai/scifact for its terms; the data is not committed here).
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import random
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from topple_pipeline.claude import ClaudeClient, SpendMeter
from topple_pipeline.config import Settings
from topple_pipeline.eval import (
    COST_GATE_USD, EdgeItem, EdgeResult, InputError, Run, _bounded, _edge_section, _err, _SumMeter,
    _write_atomic, edge_cost, tool_version, upper_cost,
)
from topple_pipeline.grade import grade_edge
from topple_pipeline.http import make_client
from topple_pipeline.resolve import Resolved
from topple_pipeline.store import Store

# SciFact's labels in the grader's words. A cited abstract with no evidence is "not enough information".
LABELS = {"SUPPORT": "supported", "CONTRADICT": "contradicted"}


@dataclass(frozen=True)
class Pair:
    claim_id: int
    doc_id: int
    claim: str
    title: str
    abstract: str
    label: str


def _rows(path: Path) -> list[dict]:
    try:
        return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    except FileNotFoundError:
        raise InputError(f"{path} not found (see --help for the download)") from None
    except (OSError, ValueError):
        raise InputError(f"{path} could not be read as JSON lines") from None


def load_pairs(data: Path, split: str) -> list[Pair]:
    """Every (claim, cited abstract) pair of a labelled split, in a fixed order."""
    claims_path, corpus_path = data / f"claims_{split}.jsonl", data / "corpus.jsonl"
    claims, corpus = _rows(claims_path), _rows(corpus_path)
    pairs = []
    try:
        docs = {int(d["doc_id"]): d for d in corpus}
        for c in claims:
            evidence = {int(k): v for k, v in c["evidence"].items()}
            for doc_id in sorted({*map(int, c["cited_doc_ids"]), *evidence}):
                found = {e["label"] for e in evidence.get(doc_id, [])}
                if len(found) > 1:
                    raise InputError(f"claim {c['id']} has conflicting labels for abstract {doc_id}")
                label = LABELS[found.pop()] if found else "cant_verify"
                doc = docs[doc_id]
                pairs.append(Pair(int(c["id"]), doc_id, c["claim"], doc["title"],
                                  " ".join(s.strip() for s in doc["abstract"]), label))
    except (KeyError, TypeError, AttributeError, ValueError):
        raise InputError(f"{claims_path} and {corpus_path} are not in SciFact's labelled format") from None
    return sorted(pairs, key=lambda p: (p.claim_id, p.doc_id))


def sample(pairs: list[Pair], n: int, seed: int) -> list[Pair]:
    """`n` pairs drawn at random; the same seed always draws the same ones."""
    ordered = sorted(pairs, key=lambda p: (p.claim_id, p.doc_id))
    if n >= len(ordered):
        return ordered
    return sorted(random.Random(seed).sample(ordered, n), key=lambda p: (p.claim_id, p.doc_id))


async def _grade(p: Pair, claude: ClaudeClient, store: Store, model: str) -> EdgeResult:
    item = EdgeItem(p.claim, f"scifact claim {p.claim_id}, abstract {p.doc_id}", p.label)
    try:
        source = Resolved(f"s{p.doc_id}", "found", None, p.title, None, p.abstract, p.title)
        g = await grade_edge(claude, store, model, p.claim, source)
        return EdgeResult(item, predicted=g.verdict, unavailable=g.unavailable)
    except Exception as e:  # noqa: BLE001 - one bad pair never sinks the run
        return EdgeResult(item, error=type(e).__name__)


def _report(run: Run, model: str, split: str, seed: int, total: int, fingerprint: str) -> str:
    head = [
        "# Topple grader on SciFact", "",
        f"- Date: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
        f"- Model (edge grading): {model}",
        f"- Sample: {len(run.edges)} of {total} pairs from the {split} split, seed {seed}",
        f"- Claims file SHA-256: {fingerprint}",
        f"- Spend (USD): ${run.spend:.4f} (metered this run; cached items cost nothing)",
        f"- Tool version: {tool_version()}",
        "- Measures grading only: each abstract is given to the grader directly, with no reference lookup.",
        "- Labels: SUPPORT = supported, CONTRADICT = contradicted, a cited abstract with no evidence = cant_verify. "
        'SciFact has no "partly" label, so a "partly" verdict is always a four-way miss.',
        "- SciFact is public and dates from 2020, so the model may have seen it in training.",
        "- Source: SciFact (Wadden et al., 2020), https://github.com/allenai/scifact",
        "",
    ]
    return "\n".join(head + _edge_section(run.edges)).rstrip() + "\n"


def main(argv: list[str] | None = None, *, claude: ClaudeClient | None = None, store: Store | None = None) -> int:
    ap = argparse.ArgumentParser(prog="topple_pipeline.scifact", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", type=Path, default=Path("eval/scifact-data/data"), help="SciFact folder (default: %(default)s)")
    ap.add_argument("--split", choices=("dev", "train"), default="dev", help="labelled split (default: %(default)s)")
    ap.add_argument("--n", type=int, default=150, help="pairs to grade (default: %(default)s)")
    ap.add_argument("--seed", type=int, default=0, help="which random sample (default: %(default)s)")
    ap.add_argument("--model", help="Claude model used for grading (default: the public grading model)")
    ap.add_argument("--out", type=Path, default=Path("eval/results-scifact.md"), help="report path (default: %(default)s)")
    ap.add_argument("--cache", type=Path, default=Path("eval/.cache.db"), help="cache file (default: %(default)s)")
    ap.add_argument("--dry-run", action="store_true", help="show the plan and the cost, then stop; spends nothing")
    ap.add_argument("--yes", action="store_true", help=f"allow a run whose upper-bound cost exceeds ${COST_GATE_USD:.0f}")
    try:
        args = ap.parse_args(argv)
    except SystemExit as e:
        return int(e.code or 0)
    if args.n < 1:
        _err("--n must be at least 1")
        return 2
    if args.out.suffix.lower() != ".md":
        _err(f"--out {args.out} must be a .md path")
        return 2
    try:
        pairs = load_pairs(args.data, args.split)
        fingerprint = hashlib.sha256((args.data / f"claims_{args.split}.jsonl").read_bytes()).hexdigest()
    except InputError as e:
        _err(str(e))
        return 2
    chosen = sample(pairs, args.n, args.seed)
    settings = Settings()
    model = args.model or settings.grade_model_demo
    typical, upper = len(chosen) * edge_cost(model), len(chosen) * upper_cost()
    plan = (f"{len(chosen)} pairs of {len(pairs)} ({args.split} split, seed {args.seed}), model {model}\n"
            f"Typical estimate: ${typical:.4f}. Upper bound: ${upper:.2f}. Cached grades cost nothing.")
    if args.dry_run:
        print(plan + "\nDry run: nothing was called and nothing was written.")
        return 0
    if upper > COST_GATE_USD and not args.yes:
        _err(f"{plan}\nThe upper bound exceeds ${COST_GATE_USD:.2f}; rerun with --yes to proceed.")
        return 2
    if claude is None and not settings.anthropic_api_key:
        _err("ANTHROPIC_API_KEY is not set (needed to grade)")
        return 2

    async def go() -> Run:
        client = make_client()
        try:
            st = store
            if st is None:
                args.cache.parent.mkdir(parents=True, exist_ok=True)
                st = Store(f"sqlite:///{args.cache}")
            cl = claude or ClaudeClient(client, settings.anthropic_api_key,
                                        SpendMeter(st, settings.daily_spend_cap_usd))
            inner, meter = cl.meter, _SumMeter(cl.meter)
            cl.meter = meter
            try:
                results = await _bounded([_grade(p, cl, st, model) for p in chosen])
            finally:
                cl.meter = inner
            return Run(edges=results, spend=meter.total)
        finally:
            await client.aclose()

    try:
        run = asyncio.run(go())
        _write_atomic(args.out, _report(run, model, args.split, args.seed, len(pairs), fingerprint))
    except KeyboardInterrupt:
        _err("Interrupted; no results file was written (finished grades stay cached)")
        return 1
    except Exception as e:  # noqa: BLE001 - readable, never a URL or credential from the message
        _err(f"Could not finish ({type(e).__name__})")
        return 1
    print(f"Wrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
