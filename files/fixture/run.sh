set -uo pipefail
OUT="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$OUT"
cd fixture
UDID=$(xcrun simctl list devices available -j | python3 -I -c '
import json, sys
d = json.load(sys.stdin)["devices"]
for rt in sorted(d, reverse=True):
    if "iOS" not in rt:
        continue
    for dev in d[rt]:
        if dev["name"].startswith("iPhone"):
            print(dev["udid"]); sys.exit()
')
echo "simulator: $UDID"
if [ -z "$UDID" ]; then xcrun simctl list runtimes; exit 2; fi
xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
xcrun simctl bootstatus "$UDID" -b > "$OUT/bootstatus.log" 2>&1 || echo "bootstatus failed"
rc=1
for attempt in 1 2; do
  LOG="$OUT/xcodebuild-$attempt.log"
  rm -rf "$OUT/result-$attempt.xcresult"
  xcodebuild test -scheme Fixture-Package -destination "id=$UDID" -parallel-testing-enabled NO \
    -resultBundlePath "$OUT/result-$attempt.xcresult" > "$LOG" 2>&1
  rc=$?
  echo "attempt $attempt xcodebuild exit: $rc"
  if grep -q "FIXTURE" "$LOG" || grep -q "error: .*\.swift" "$LOG"; then break; fi
  echo "--- no test output on attempt $attempt; log tail ---"
  grep -v '^\s*$' "$LOG" | tail -40 | cut -c1-300
done
grep -E "FIXTURE|error:|fatal error|Fatal|crash|Restarting|Testing failed|encountered an error|Test Case .*(passed|failed)|Executed|TEST (SUCCEEDED|FAILED)|BUILD FAILED" "$LOG" | cut -c1-400 | head -120
echo "xcodebuild exit: $rc"
exit $rc
