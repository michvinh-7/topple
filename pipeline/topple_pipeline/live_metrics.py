"""Scoring for Topple Live's eval: turn labelled data into samples, outcomes into numbers.

Pure functions, no network. live_eval runs the checks and prints these.
"""

from __future__ import annotations

from collections import defaultdict
from itertools import zip_longest

from .claims import MAX_CLAIMS

VERDICTS = ("supported", "shaky", "unsupported", "unverified")
# eval/edges.jsonl labels (a human read the paper) -> the verdict Topple Live should give
EDGE_LABEL_TO_VERDICT = {"supported": "supported", "partly": "shaky", "contradicted": "unsupported"}


def edges_to_samples(rows: list[dict], limit: int | None = None) -> list[dict]:
    """Labelled claim+DOI rows as live samples. With a limit, labels are interleaved so every one is represented."""
    by_label: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        if r.get("label") in EDGE_LABEL_TO_VERDICT:
            by_label[r["label"]].append(r)
    ordered = [r for group in zip_longest(*by_label.values()) for r in group if r is not None]
    if limit is not None:
        ordered = ordered[:limit]
    return [{"id": f"edge-{i}", "note": f"labelled {r['label']}",
             "text": f"{r['claim']} (doi:{r['doi']})",
             "expect": {r["claim"]: EDGE_LABEL_TO_VERDICT[r["label"]]}}
            for i, r in enumerate(ordered, 1)]


def _rate(num: int, den: int) -> float | None:
    return num / den if den else None


def score(outcomes: list) -> dict:
    """Accuracy, confusion matrix and the two error rates over every expectation of every outcome that ran."""
    confusion: dict[str, dict[str, int]] = {v: defaultdict(int) for v in VERDICTS}
    n = answered = correct = 0
    wrong_supported = wrong_unsupported = not_supported = want_supported = 0
    for o in outcomes:
        if not o.ok:
            continue
        for _, want, got in o.met:
            n += 1
            if got is None:
                continue
            answered += 1
            confusion[want][got] += 1
            correct += want == got
            if want == "supported":
                want_supported += 1
                wrong_unsupported += got == "unsupported"
            else:
                not_supported += 1
                wrong_supported += got == "supported"
    return {"n": n, "answered": answered, "no_match": n - answered, "correct": correct,
            "accuracy": _rate(correct, answered),
            "false_supported_rate": _rate(wrong_supported, not_supported),
            "false_unsupported_rate": _rate(wrong_unsupported, want_supported),
            "confusion": {w: dict(g) for w, g in confusion.items()}}


def _percentile(sorted_vals: list[float], p: float) -> float:
    i = p * (len(sorted_vals) - 1)
    lo = int(i)
    hi = min(lo + 1, len(sorted_vals) - 1)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (i - lo)


def latency(outcomes: list) -> dict:
    secs = sorted(o.seconds for o in outcomes if o.ok and o.seconds is not None)
    costs = [o.cost_usd for o in outcomes if o.ok and o.cost_usd is not None]
    return {"p50": _percentile(secs, 0.5) if secs else None, "p95": _percentile(secs, 0.95) if secs else None,
            "slowest": secs[-1] if secs else None,
            "mean_cost": sum(costs) / len(costs) if costs else None, "total_cost": sum(costs)}


def flip_rate(runs: list[list]) -> dict:
    """How many samples got a different verdict between repeats of the same run (a tool that disagrees with itself)."""
    if len(runs) < 2:
        return {"samples": 0, "flipped": [], "rate": None}
    seen: dict[str, list[tuple]] = defaultdict(list)
    for run in runs:
        for o in run:
            if o.ok:
                seen[o.id].append(tuple(g for _, _, g in o.met) or tuple(c.get("verdict") for c in o.claims))
    flipped = sorted(i for i, v in seen.items() if len(set(v)) > 1)
    return {"samples": len(seen), "flipped": flipped, "rate": _rate(len(flipped), len(seen))}


def check_invariants(text: str, claims: list[dict]) -> list[str]:
    """Structural promises of /claims/check that must hold whatever Claude says. Empty means all kept."""
    problems: list[str] = []
    if len(claims) > MAX_CLAIMS:
        problems.append(f"more than {MAX_CLAIMS} claims ({len(claims)})")
    for c in claims:
        cid, ctext = c.get("id", "?"), c.get("text", "")
        span = c.get("span")
        if span is None:
            if ctext not in text:
                problems.append(f"{cid}: claim is not in the text and has no span")
        elif text[span[0]:span[1]] != ctext:
            problems.append(f"{cid}: span {span} does not select the claim")
        if c.get("verdict") not in VERDICTS:
            problems.append(f"{cid}: unknown verdict {c.get('verdict')!r}")
        s = c.get("score")
        if s is not None and not 0 <= s <= 1:
            problems.append(f"{cid}: score {s} outside 0..1")
    return problems
