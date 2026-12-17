#!/bin/bash
set -euo pipefail
root=$(pwd)
work="$root/../url-bench"
read -r runtime devtype < <(python3 "$root/.bench-url/pick_sim.py")
device=$(xcrun simctl create "NitroUI URL bench" "$devtype" "$runtime")
trap 'xcrun simctl delete "$device" || true' EXIT
xcrun simctl bootstatus "$device" -b
app="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
rm -rf "$work/run"
python3 "$root/scripts/performance/ios/harness/paired.py" --device "$device" --pairs 32 \
  --baseline "$work/baseline/$app" --candidate "$work/candidate/$app" --output "$work/run" > "$work/paired.log" 2>&1 || { tail -80 "$work/paired.log"; exit 1; }
grep -E 'url-(append|read|record)|pairs|Pairs' "$work/run/summary.md" || true
python3 "$root/.bench-url/summarize.py" "$work/run/raw.jsonl"
echo
echo '== Environment =='
echo "Warmup pairs: 2 (discarded); measured pairs: 32; AB/BA alternation; Release builds with compiled main.hbc"
echo "Simulator runtime: $runtime  device type: $devtype"
sw_vers
uname -m
sysctl -n machdep.cpu.brand_string
sysctl -n hw.ncpu
xcodebuild -version
bun --version
