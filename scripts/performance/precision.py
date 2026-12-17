"""Sequential precision for a median change across complete AB/BA blocks."""

import argparse
from dataclasses import dataclass
import json
import math
from pathlib import Path
import statistics


PRIMARY_METRICS = ("mmkvReadMs", "renderUpdateMs")
PLANNED_LOOKS = (20, 24, 32, 48, 64, 96, 128, 192, 256)
DEFAULT_MAX_PAIRS = 256


def add_sample(sessions, row):
    if not isinstance(row, dict):
        raise ValueError("expected a JSON object")
    session = row.get("session")
    pair = row.get("pair")
    position = row.get("position")
    variant = row.get("variant")
    metrics = row.get("metrics")
    if not isinstance(session, str) or not session.strip():
        raise ValueError("expected a session identifier")
    if type(pair) is not int or pair < 1:
        raise ValueError("expected a positive pair number")
    if type(position) is not int or position not in (1, 2):
        raise ValueError("expected position 1 or 2")
    if variant not in ("baseline", "candidate"):
        raise ValueError("expected variant baseline or candidate")
    if not isinstance(metrics, dict) or not metrics:
        raise ValueError("expected a nonempty metrics object")
    for name, value in metrics.items():
        if not name or type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError(f"invalid numeric metric {name!r}")

    pairs = sessions.setdefault(session, {})
    launches = pairs.setdefault(pair, {})
    if position in launches:
        raise ValueError(f"duplicate launch in {session}, pair {pair}, position {position}")
    launches[position] = (variant, metrics)


def read_sessions(paths):
    sessions = {}
    for path in paths:
        with path.open() as source:
            for line_number, line in enumerate(source, 1):
                try:
                    row = json.loads(line)
                    add_sample(sessions, row)
                except ValueError as error:
                    raise ValueError(f"{path}:{line_number}: {error}") from error
    if not sessions:
        raise ValueError("no measurements")
    return sessions


def ordered_pairs(pairs, expected_count):
    count = len(pairs)
    if expected_count is not None and count != expected_count:
        raise ValueError(f"expected {expected_count} pairs, found {count}")
    if count < 2 or count % 2 or min(pairs) != 1 or max(pairs) != count:
        raise ValueError("expected an even number of consecutive pairs starting at 1")

    previous_first = None
    names = None
    samples = []
    for number in range(1, count + 1):
        launches = pairs[number]
        if len(launches) != 2:
            raise ValueError(f"pair {number} is incomplete")
        first, first_metrics = launches[1]
        second, second_metrics = launches[2]
        if first == second or first == previous_first:
            raise ValueError(f"pair {number} violates the alternating AB/BA order")
        previous_first = first
        if names is None:
            names = first_metrics.keys()
        if first_metrics.keys() != names or second_metrics.keys() != names:
            raise ValueError(f"pair {number} has inconsistent metric names")
        samples.append((first, {first: first_metrics, second: second_metrics}))
    return samples


def median_interval(blocks, comparisons=1):
    # The two tails of Binomial(n, 0.5) determine the order statistics
    # that cover the population median at alpha = 0.05 / comparisons.
    n = len(blocks)
    outcomes = 2 ** n
    tail = 0
    rank = 0
    for index in range(n // 2):
        tail += math.comb(n, index)
        if 40 * comparisons * tail > outcomes:
            break
        rank += 1
    if rank == 0:
        return None
    ordered = sorted(blocks)
    return ordered[rank - 1], ordered[-rank]


def metric_changes(samples, name):
    baseline = [arms["baseline"][name] for _, arms in samples]
    candidate = [arms["candidate"][name] for _, arms in samples]
    relative = min(baseline) > 0 and min(candidate) > 0
    if relative:
        changes = [math.log(b) - math.log(a) for a, b in zip(baseline, candidate)]
    else:
        changes = [b - a for a, b in zip(baseline, candidate)]
    return relative, changes


def balanced_blocks(changes):
    return [(ab + ba) / 2 for ab, ba in zip(changes[::2], changes[1::2])]


@dataclass(frozen=True)
class PrecisionPlan:
    max_pairs: int = DEFAULT_MAX_PAIRS
    target_pp: float = 5.0
    equivalence_pp: float = 5.0

    def __post_init__(self):
        if type(self.max_pairs) is not int or self.max_pairs < PLANNED_LOOKS[0] or self.max_pairs % 2:
            raise ValueError("maximum pairs must be even and at least 20")
        for value in (self.target_pp, self.equivalence_pp):
            if type(value) not in (int, float) or not math.isfinite(value) or value <= 0:
                raise ValueError("precision and equivalence margins must be finite and positive")

    @property
    def looks(self):
        return [n for n in PLANNED_LOOKS if n < self.max_pairs] + [self.max_pairs]

    def as_dict(self):
        return {
            "looks": self.looks,
            "maxPairs": self.max_pairs,
            "targetPp": self.target_pp,
            "equivalencePp": self.equivalence_pp,
            "primaryMetrics": list(PRIMARY_METRICS),
            "familywiseConfidence": 0.95,
        }


def compare_margin(value, margin):
    # Log and exponential round trips can move an exact boundary by a few ulps.
    if math.isclose(abs(value), margin, rel_tol=1e-12):
        value = math.copysign(margin, value)
    if value > margin:
        return 1
    if value < -margin:
        return -1
    return 0


def metric_interval(samples, name, comparisons, equivalence_pp, *, absolute_pp=False):
    if name not in samples[0][1]["baseline"]:
        raise ValueError(f"missing primary metric {name}")
    if absolute_pp:
        changes = [arms["candidate"][name] - arms["baseline"][name] for _, arms in samples]
    else:
        relative, changes = metric_changes(samples, name)
        if not relative:
            raise ValueError(f"relative precision requires strictly positive values for {name}")

    def effect(value):
        if absolute_pp:
            return value
        return 100 * math.expm1(value)

    blocks = balanced_blocks(changes)
    estimate = statistics.median(blocks)
    interval = median_interval(blocks, comparisons)
    change = effect(estimate)
    low = None
    high = None
    radius = None
    classification = "inconclusive"
    if interval is not None:
        low = effect(interval[0])
        high = effect(interval[1])
        radius = max(change - low, high - change)
        low_side = compare_margin(low, equivalence_pp)
        high_side = compare_margin(high, equivalence_pp)
        if low_side > 0:
            classification = "regression"
        elif high_side < 0:
            classification = "improvement"
        elif low_side == 0 and high_side == 0:
            classification = "equivalent"
    return {
        "changePct": change, "lowerPct": low, "upperPct": high,
        "radiusPp": radius, "classification": classification,
    }


def evaluate_samples(samples, plan):
    count = len(samples)
    if count not in plan.looks:
        raise ValueError(f"{count} pairs is outside the planned looks {plan.looks}")
    comparisons = len(plan.looks) * len(PRIMARY_METRICS)
    results = {}
    for name in PRIMARY_METRICS:
        results[name] = metric_interval(samples, name, comparisons, plan.equivalence_pp)

    precise = all(metric["radiusPp"] is not None and metric["radiusPp"] <= plan.target_pp
                  for metric in results.values())
    if precise:
        reason = "precision_reached"
    elif count == plan.max_pairs:
        reason = "maximum_reached"
    else:
        reason = "continue"
    return {
        **plan.as_dict(), "pairs": count, "blocks": count // 2,
        "metrics": results, "stop": reason != "continue", "reason": reason,
    }


def evaluate_precision(raw_path, plan):
    sessions = read_sessions([Path(raw_path)])
    if len(sessions) != 1:
        raise ValueError("a precision decision requires exactly one session")
    pairs, = sessions.values()
    samples = ordered_pairs(pairs, None)
    return evaluate_samples(samples, plan)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", type=Path)
    parser.add_argument("--target-pp", type=float, default=5.0)
    parser.add_argument("--max-pairs", type=int, default=DEFAULT_MAX_PAIRS)
    args = parser.parse_args()
    try:
        plan = PrecisionPlan(max_pairs=args.max_pairs, target_pp=args.target_pp)
        decision = evaluate_precision(args.raw, plan)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps(decision, indent=2, allow_nan=False))
