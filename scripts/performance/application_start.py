"""Compare `NitroApplication.start` between the two installed benchmark builds on one device."""

import argparse
import json
import os
from pathlib import Path
import statistics
import subprocess

from precision import metric_interval, ordered_pairs, read_sessions


HERE = Path(__file__).resolve().parent
VARIANTS = ("baseline", "candidate")
METRIC = "applicationStartMs"
MARGIN = 5

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--pairs", type=int, default=64, help="Measured pairs, after one warmup per build")
parser.add_argument("--output", required=True, type=Path)
args = parser.parse_args()
if args.pairs < 2 or args.pairs % 2:
    parser.error("--pairs must be a positive even number")
serial = os.environ["ANDROID_SERIAL"]
args.output.mkdir(parents=True, exist_ok=False)
raw_path = args.output / "raw.jsonl"
with raw_path.open("x") as raw:
    for pair in range(args.pairs + 1):
        # Pair zero warms both builds. Reverse the order for each subsequent pair.
        order = VARIANTS if pair % 2 else VARIANTS[::-1]
        for position, variant in enumerate(order, start=1):
            package = f"com.margelo.nitroui.example.{variant}"
            result_file = args.output / f"pair-{pair:02d}-{position}-{variant}.json"
            command = ["bun", HERE / "launch.ts", serial, package, result_file.resolve(), "128", "application-start"]
            try:
                subprocess.run(command, check=True, timeout=120)
            finally:
                subprocess.run(["adb", "-s", serial, "shell", "am", "force-stop", package], check=True, timeout=30)
            result = json.loads(result_file.read_text())
            if pair:
                row = {"session": serial, "pair": pair, "position": position, "variant": variant, "metrics": result["metrics"]}
                raw.write(json.dumps(row, allow_nan=False) + "\n")
                raw.flush()

pairs = read_sessions([raw_path])[serial]
samples = ordered_pairs(pairs, args.pairs)
medians = {variant: statistics.median(arms[variant][METRIC] for _, arms in samples) for variant in VARIANTS}
report = {"pairs": args.pairs, "medianMs": medians, "change": metric_interval(samples, METRIC, 1, MARGIN)}
print(json.dumps(report, indent=2, allow_nan=False))
