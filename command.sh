set -uo pipefail
B=/tmp/nui-bench
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
if ! grep -q 'unicodeScalars.firstIndex' packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/TextLine.swift; then
  echo "Base checkout: no measurement here; both arms are measured in the head job."
  exit 0
fi
"$B/firstline-bench" > "$E/micro.txt" 2>&1; micro=$?
ok=0
for i in 1 2 3 4 5 6; do
  if python3 - <<'PY'
import subprocess
subprocess.run(["xcrun","simctl","list","devices","--json"],check=True,timeout=300,stdout=subprocess.DEVNULL)
PY
  then ok=1; break; fi
  echo "simctl list attempt $i timed out or failed"; sleep 30
done
harness=1
if [ $ok = 1 ]; then
  xcrun simctl shutdown all >/dev/null 2>&1 || true
  read -r runtime dtype <<< "$(python3 .bench/pick_sim.py)"
  device=$(xcrun simctl create "NitroUI firstLine bench" "$dtype" "$runtime")
  trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1 || true; xcrun simctl delete "$device" || true' EXIT
  xcrun simctl bootstatus "$device" -b > "$E/bootstatus.log" 2>&1
  sleep 60
  for i in 1 2 3 4 5 6; do
    timeout 300 xcrun simctl list devices --json >/dev/null 2>&1 && break
    echo "post-boot simctl list attempt $i failed"; sleep 30
  done
  app="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
  python3 scripts/performance/ios/harness/paired.py --device "$device" --pairs 64 \
    --baseline "$B/baseline/$app" --candidate "$B/candidate/$app" --output "$B/harness-run" > "$E/harness.log" 2>&1
  harness=$?
  cp -r "$B/harness-run" "$E/" 2>/dev/null || true
fi
echo "== Environment =="
echo "Simulator runtime: ${runtime:-none} device type: ${dtype:-none}"
sw_vers | tr '\n' ' '; echo; xcodebuild -version | tr '\n' ' '; echo
sysctl -n machdep.cpu.brand_string; sysctl -n hw.logicalcpu; uname -m
echo "candidate $(git -C "$B/candidate" rev-parse HEAD)  baseline (head minus PR diff) $(git -C "$B/baseline" rev-parse HEAD)"
echo "== Harness exit $harness (simctl ready=$ok); last lines =="
tail -5 "$E/harness.log" 2>/dev/null || true
echo "== Paired Release Harness iOS Simulator: 2 warmup + 64 AB/BA pairs, text rows (threadCpuNs, main thread) =="
grep -E 'Pairs|---|text-update' "$B/harness-run/summary.md" 2>/dev/null || echo "no summary"
echo "Measured launches: $(grep -c '"phase": "measurement"' "$B/harness-run/raw.jsonl" 2>/dev/null || echo 0)"
echo "== Swift microbench exit $micro =="
cat "$E/micro.txt"
[ $micro = 0 ] && [ $harness = 0 ]