#!/bin/bash
set -u
mkdir -p "$EVIDENCE_DIR"
runtime=$(xcrun simctl list runtimes available -j | python3 -I -c 'import json,sys; r=[x for x in json.load(sys.stdin)["runtimes"] if x.get("platform")=="iOS"]; print(r[-1]["identifier"])')
dtype=$(xcrun simctl list devicetypes -j | python3 -I -c 'import json,sys; d=[x for x in json.load(sys.stdin)["devicetypes"] if x["name"].startswith("iPhone")]; print(d[-1]["identifier"])')
echo "runtime=$runtime devicetype=$dtype"
device=$(xcrun simctl create "Review Harness" "$dtype" "$runtime")
trap 'xcrun simctl delete "$device"' EXIT
xcrun simctl bootstatus "$device" -b > "$EVIDENCE_DIR/boot.log" 2>&1
cd apps/example
NO_COLOR=1 bun run test:ios --device "$device" --test-timeout 15000 list-shrink > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
echo "=== harness exit status: $status"
grep -nE 'REVIEW|applies the smaller|disconnected|crashed|stopped responding|did not run|Tests:|Files:|passed|failed|Expected|Received|error' "$EVIDENCE_DIR/harness.log" | tail -80
echo "=== tail"
tail -40 "$EVIDENCE_DIR/harness.log"
