"""How often does Topple Live's evidence search find the paper a claim came from?

    python -m topple_pipeline.live_retrieval                       # eval/live/uncited.json
    python -m topple_pipeline.live_retrieval --samples FILE

Free: it asks OpenAlex only, never Claude. Each sample needs a `source_doi`. The search runs on the
claim's own wording, the way Topple Live searches when the extractor gives no usable keywords, so this
is a floor: the extractor's keyword query can only do better on a real check.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

import httpx

from .http import UpstreamError, get_json, openalex_params
from .resolve import OPENALEX

DEFAULT_SAMPLES = Path(__file__).resolve().parents[2] / "eval" / "live" / "uncited.json"
DEPTH = 10  # how far down the result list to look


def rank_of(doi: str, works: list[dict]) -> int | None:
    """1-based place of `doi` among the works that have an abstract (only those can be graded)."""
    place = 0
    for w in works:
        if not w.get("abstract_inverted_index"):
            continue
        place += 1
        if (w.get("doi") or "").lower().endswith(doi.lower()):
            return place
    return None


async def run_retrieval(client: httpx.AsyncClient, samples: list[dict]) -> list[dict]:
    rows = []
    for s in samples:
        if not s.get("source_doi"):
            continue
        params = {"search": s["text"], "filter": "has_abstract:true,is_retracted:false", "per_page": DEPTH}
        try:
            data = await get_json(client, OPENALEX, openalex_params(params))
            works = [w for w in (data or {}).get("results", []) if isinstance(w, dict)]
        except UpstreamError:
            works = []
        rows.append({"id": s["id"], "rank": rank_of(s["source_doi"], works)})
    return rows


def summarize(rows: list[dict]) -> dict:
    ranks = {r["id"]: r["rank"] for r in rows}
    at = lambda k: sum(1 for v in ranks.values() if v is not None and v <= k)
    return {"n": len(rows), "at1": at(1), "at3": at(3), "at6": at(6), "at10": at(DEPTH),
            "missed": [i for i, v in ranks.items() if v is None]}


def retrieval_report(rows: list[dict]) -> str:
    s = summarize(rows)
    pct = lambda k: f"{k}/{s['n']} ({round(100 * k / s['n'])}%)" if s["n"] else "n/a"
    lines = [f"source paper found first: {pct(s['at1'])}",
             f"found in the top 3: {pct(s['at3'])}   <- what Topple Live grades today",
             f"found in the top 6: {pct(s['at6'])}", f"found in the top {DEPTH}: {pct(s['at10'])}"]
    if s["missed"]:
        lines.append(f"not found in the top {DEPTH}: " + ", ".join(s["missed"]))
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m topple_pipeline.live_retrieval", description=__doc__.split("\n\n")[0])
    p.add_argument("--samples", type=Path, default=DEFAULT_SAMPLES)
    args = p.parse_args(argv)
    samples = json.loads(args.samples.read_text(encoding="utf-8"))

    async def go() -> list[dict]:
        async with httpx.AsyncClient() as client:
            return await run_retrieval(client, samples)

    print(retrieval_report(asyncio.run(go())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
