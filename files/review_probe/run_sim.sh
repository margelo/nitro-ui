#!/bin/bash
set -u
mkdir -p "$EVIDENCE_DIR"
pick=$(python3 -I review_probe/pick_device.py)
echo "pick=$pick"
runtime=${pick%% *}
dtype=${pick##* }
device=$(xcrun simctl create "Review Harness" "$dtype" "$runtime" 2>"$EVIDENCE_DIR/create.err")
if [ -z "$device" ]; then
  cat "$EVIDENCE_DIR/create.err"
  device=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys; d=[x["udid"] for k,v in json.load(sys.stdin)["devices"].items() if "iOS" in k for x in v if x["name"].startswith("iPhone")]; print(d[-1] if d else "")')
  echo "fallback_device=$device"
else
  trap 'xcrun simctl delete "$device"' EXIT
fi
echo "device=$device"
cd apps/example
bun run test:ios --skip-build --device "$device" review-oversized-cache > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
tail -n 60 "$EVIDENCE_DIR/harness.log"
echo '--- RESULT lines ---'
grep -o 'RESULT [^"]*' "$EVIDENCE_DIR/harness.log" | sort -u
echo "harness_exit=$status"
exit $status
