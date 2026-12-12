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
xcodebuild test -scheme Fixture-Package -destination "id=$UDID" -parallel-testing-enabled NO \
  -resultBundlePath "$OUT/result.xcresult" > "$OUT/xcodebuild.log" 2>&1
rc=$?
grep -E "FIXTURE|error:|XCTAssert|Test Case .*(passed|failed)|Executed|TEST (SUCCEEDED|FAILED)|BUILD FAILED" "$OUT/xcodebuild.log" | head -120
echo "xcodebuild exit: $rc"
exit $rc
