"""Calculate simultaneous intervals for eight thread-counter outcomes at 64 completed pairs."""

import argparse
import json
from pathlib import Path
import sys

performance_dir = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(performance_dir))
from precision import metric_interval, ordered_pairs, read_sessions


PAIRS = 64
METRICS = (
    "mmkvReadMs", "mmkvThreadCpuMs", "mmkvCycles", "mmkvInstructions",
    "renderUpdateMs", "renderThreadCpuMs", "renderCycles", "renderInstructions",
)


def verify_counter_windows(folder, pairs):
    for number, launches in pairs.items():
        for position, (arm, metrics) in launches.items():
            file = folder / f"pair-{number:02d}-{position}-{arm}.json"
            trace = json.loads(file.read_text())
            if metrics != trace["metrics"]:
                raise ValueError(f"{file.name}: raw metrics disagree with the launch trace")
            for tag in ("mmkv", "render"):
                window = trace["counters"][tag]
                enabled = window["enabledNs"]
                running = window["runningNs"]
                if type(enabled) is not int or type(running) is not int or enabled <= 0 or running != enabled:
                    raise ValueError(f"{file.name}: {tag} needs full PMU coverage, got {running}/{enabled} ns")
                for suffix, field in (("Cycles", "cycles"), ("Instructions", "instructions"), ("ThreadCpuMs", "threadCpuMs")):
                    if metrics[tag + suffix] != window[field]:
                        raise ValueError(f"{file.name}: {tag} {field} disagrees with the PMU trace")


def analyze(folder):
    metadata = (folder / "session.json").read_text()
    session = json.loads(metadata)
    if session.get("adaptive") is not False or session.get("pairs") != PAIRS:
        raise ValueError("expected a fixed 64-pair plan")
    if not session.get("finished") or session.get("completedPairs") != PAIRS:
        raise ValueError("the session did not complete 64 pairs")
    raw = folder / "raw.jsonl"
    sessions = read_sessions([raw])
    lease = session["lease"]
    if set(sessions) != {lease}:
        raise ValueError("raw measurements must belong to the recorded lease")
    samples = ordered_pairs(sessions[lease], PAIRS)
    if samples[0][0] != session["first"]:
        raise ValueError("the first measured pair differs from the registered order")

    verify_counter_windows(folder, sessions[lease])
    comparisons = len(METRICS)
    metrics = {}
    for name in METRICS:
        metrics[name] = metric_interval(samples, name, comparisons, 5)
    return {
        "lease": lease, "pairs": PAIRS, "blocks": PAIRS // 2,
        "familywiseConfidence": 0.95, "equivalencePp": 5, "metrics": metrics,
    }


def markdown(result):
    lines = [
        "## Paired Android thread counters",
        "",
        "| Metric | Candidate change | Simultaneous 95% interval | Decision at ±5% |",
        "|---|---:|---:|---|",
    ]
    for name, metric in result["metrics"].items():
        low = metric["lowerPct"]
        high = metric["upperPct"]
        change = metric["changePct"]
        decision = metric["classification"]
        lines.append(f"| {name} | {change:+.2f}% | [{low:+.2f}%, {high:+.2f}%] | {decision} |")
    lines.extend([
        "",
        "At the fixed 64-pair endpoint, each of 32 AB/BA blocks contributes one mean log ratio. "
        "Changes are block medians converted to percent. The exact rank intervals control the "
        "5% error budget across eight outcomes on this lease, assuming independent blocks with a common median. "
        "All user-mode PMU counts cover the full time the event group was enabled. Positive changes mean larger candidate values.",
    ])
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="completed run containing the session, raw measurements and per-launch traces")
    parser.add_argument("--markdown", action="store_true", help="write a GitHub Markdown table")
    args = parser.parse_args()
    try:
        result = analyze(args.folder)
    except (KeyError, TypeError, ValueError, OSError) as error:
        parser.exit(1, f"{error}\n")
    if args.markdown:
        output = markdown(result)
    else:
        output = json.dumps(result, indent=2, allow_nan=False)
    print(output)
