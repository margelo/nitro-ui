"""Summarize interleaved Android performance measurements as GitHub Markdown."""

import argparse
import json
import math
import statistics
from pathlib import Path

from precision import (
    PrecisionPlan, balanced_blocks, evaluate_samples, median_interval,
    metric_changes, ordered_pairs, read_sessions,
)


def level(values):
    median = statistics.median(values)
    mean = statistics.fmean(values)
    if mean <= 0:
        return f"{median:.5g} (CV n/a)"
    deviation = statistics.stdev(values)
    return f"{median:.5g} ({deviation / mean:.1%})"


def metric_row(name, samples, decision):
    baseline = [arms["baseline"][name] for _, arms in samples]
    candidate = [arms["candidate"][name] for _, arms in samples]
    relative, changes = metric_changes(samples, name)
    by_order = {"baseline": [], "candidate": []}
    for (first, _), change in zip(samples, changes):
        by_order[first].append(change)

    def display(change):
        if relative:
            ratio_change = math.expm1(change)
            return f"{ratio_change:+.2%}"
        return f"{change:+.5g}"

    blocks = balanced_blocks(changes)
    estimate = statistics.median(blocks)
    bounds = "n/a"
    if decision is None:
        interval = median_interval(blocks)
        if interval is not None:
            low, high = interval
            bounds = f"{display(low)} to {display(high)}"
    elif name in decision["metrics"]:
        primary = decision["metrics"][name]
        low, high = primary["lowerPct"], primary["upperPct"]
        if low is not None:
            bounds = f"{low:+.2f}% to {high:+.2f}% ({primary['classification']})"
    else:
        bounds = "descriptive"
    deciles = statistics.quantiles(changes, n=10, method="inclusive")
    ab_median = statistics.median(by_order["baseline"])
    ba_median = statistics.median(by_order["candidate"])
    return (
        f"| {name} | {level(baseline)} | {level(candidate)} | {display(estimate)} | {bounds} "
        f"| {display(deciles[0])} to {display(deciles[-1])} "
        f"| {display(ab_median)} / {display(ba_median)} |"
    )


def report(sessions, expected_count, decisions=None):
    lines = ["## Paired Android performance"]
    for session, pairs in sessions.items():
        try:
            samples = ordered_pairs(pairs, expected_count)
        except ValueError as error:
            raise ValueError(f"{session}: {error}") from error
        decision = decisions.get(session) if decisions else None
        interval_label = "Simultaneous 95% interval" if decision else "95% interval"
        lines.extend([
            "",
            f"### {session} ({len(samples)} pairs)",
            "",
            "| Metric | Baseline median (CV) | Candidate median (CV) | Change | " + interval_label + " "
            "| Pair P10 to P90 | AB / BA medians |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ])
        _, first = samples[0]
        for name in sorted(first["baseline"]):
            lines.append(metric_row(name, samples, decision))
        if decision:
            precision_reached = decision["reason"] == "precision_reached"
            outcome = "met" if precision_reached else "unmet"
            lines.extend([
                "", f"At {decision['pairs']} pairs, the joint ±{decision['targetPp']:g} percentage-point "
                f"precision target is {outcome}. Practical equivalence "
                f"requires the whole interval to fit inside ±{decision['equivalencePp']:g}%.",
            ])

    lines.extend([
        "",
        "Positive change means the candidate value is higher. Each adjacent AB/BA block "
        "contributes one mean log ratio. Change is the median across blocks, converted to percent. "
        "Metrics containing zero or negative readings use absolute differences in the metric's units.",
        "",
        "CV is the sample standard deviation divided by the mean. Pair P10 to P90 shows the "
        "spread of individual paired changes. AB runs the baseline first and BA runs the candidate first. "
        "Rank intervals assume independent blocks with a common median within the lease.",
    ])
    if decisions:
        lines.extend([
            "", "Primary intervals allocate the 5% familywise error budget equally across the "
            "prespecified looks and both timings. CPU and PSS are descriptive. Drift or serial "
            "dependence between blocks can affect coverage.",
        ])
    return "\n".join(lines)


def verify_session(metadata, sessions):
    lease = metadata["lease"]
    if not metadata.get("finished") or lease not in sessions:
        raise ValueError(f"{lease}: session is unfinished or missing from the raw measurements")
    maximum = metadata["pairs"]
    if metadata.get("precisionPlan") is None:
        if metadata.get("adaptive") or metadata.get("completedPairs", maximum) != maximum:
            raise ValueError(f"{lease}: incomplete or unplanned adaptive session")
        ordered_pairs(sessions[lease], maximum)
        return None
    config = metadata["precisionPlan"]
    plan = PrecisionPlan(max_pairs=config["maxPairs"], target_pp=config["targetPp"],
                         equivalence_pp=config["equivalencePp"])
    if config != plan.as_dict() or maximum != plan.max_pairs:
        raise ValueError(f"{lease}: inconsistent precision plan")
    samples = ordered_pairs(sessions[lease], metadata["completedPairs"])
    if samples[0][0] != metadata["first"]:
        raise ValueError(f"{lease}: recorded launch order differs from the plan")
    adaptive = metadata["adaptive"]
    if type(adaptive) is not bool:
        raise ValueError(f"{lease}: expected an adaptive or fixed-horizon experiment")
    checkpoints = []
    for count in plan.looks:
        if count > len(samples):
            break
        decision = evaluate_samples(samples[:count], plan)
        checkpoints.append((count, decision["reason"]))
        if adaptive and decision["stop"]:
            break
    if not checkpoints or checkpoints[-1][0] != len(samples):
        raise ValueError(f"{lease}: measurements ended outside the allowed stopping rule")
    if (adaptive and not decision["stop"]) or (not adaptive and len(samples) != maximum):
        raise ValueError(f"{lease}: data ended before the required stopping point")
    saved = [(look["pairs"], look["reason"]) for look in metadata["precisionLooks"]]
    if saved != checkpoints:
        raise ValueError(f"{lease}: stored and recomputed precision checkpoints differ")
    return decision


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", nargs="+", type=Path, help="one JSONL sample per measured launch")
    parser.add_argument("--expect-pairs", type=int, help="planned measured pairs per session")
    parser.add_argument("--session", type=Path, help="validate run completion and preregistered looks")
    args = parser.parse_args()
    try:
        sessions = read_sessions(args.raw)
        if args.session is not None and len(sessions) != 1:
            raise ValueError("--session requires one lease")
        if args.session is not None:
            paths = [args.session]
        else:
            paths = {path.with_name("session.json") for path in args.raw}
            paths = [path for path in paths if path.is_file()]
        decisions = {}
        for path in paths:
            metadata = json.loads(path.read_text())
            decision = verify_session(metadata, sessions)
            if decision is not None:
                decisions[metadata["lease"]] = decision
        markdown = report(sessions, args.expect_pairs, decisions)
    except (KeyError, OSError, TypeError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(markdown)
