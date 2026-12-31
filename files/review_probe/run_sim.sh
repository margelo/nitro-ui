#!/bin/bash
set -u
mkdir -p "$EVIDENCE_DIR"
runtime=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys; r=[x for x in json.load(sys.stdin)["runtimes"] if x.get("platform")=="iOS" and x.get("isAvailable")]; print(r[-1]["identifier"] if r else "")')
dtype=$(xcrun simctl list devicetypes -j | python3 -c 'import json,sys; d=[x["identifier"] for x in json.load(sys.stdin)["devicetypes"] if x["name"].startswith("iPhone")]; p=[x for x in d if "iPhone-17" in x and x.endswith("iPhone-17")]; print(p[0] if p else d[-1])')
echo "runtime=$runtime devicetype=$dtype"
device=$(xcrun simctl create "Review Harness" "$dtype" "$runtime")
trap 'xcrun simctl delete "$device"' EXIT
cd apps/example
bun run test:ios --skip-build --device "$device" review-oversized-cache > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
echo "harness_exit=$status"
tail -n 60 "$EVIDENCE_DIR/harness.log"
echo '--- RESULT lines ---'
grep -o 'RESULT [^"]*' "$EVIDENCE_DIR/harness.log" | sed 's/ CHECK.*//; s/ MISMATCH.*//' | sort -u
