#!/bin/bash
set -u
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
if [ ! -f apps/example/__tests__/text-dynamic-type.ios.harness.tsx ]; then
  echo 'BASE checkout: text-dynamic-type harness file absent; nothing to run.'
  exit 0
fi
xcrun simctl list runtimes -j > "$EV/runtimes.json"
read -r RT DT < <(python3 -I -c '
import json,sys
r=[x for x in json.load(open(sys.argv[1]))["runtimes"] if x.get("platform")=="iOS" and x.get("isAvailable")]
r.sort(key=lambda x: [int(p) for p in x["version"].split(".")])
rt=r[-1]
phones=[d["identifier"] for d in rt.get("supportedDeviceTypes",[]) if d.get("productFamily")=="iPhone"]
pref=[p for p in phones if p.endswith("iPhone-17")] or [p for p in phones if "Pro" not in p] or phones
print(rt["identifier"], pref[-1])
' "$EV/runtimes.json")
echo "runtime=$RT devicetype=$DT"
DEV=$(xcrun simctl create 'NUI DynamicType' "$DT" "$RT")
trap 'xcrun simctl shutdown "$DEV" >/dev/null 2>&1; xcrun simctl delete "$DEV" >/dev/null 2>&1' EXIT
xcrun simctl bootstatus "$DEV" -b > "$EV/boot.log" 2>&1
BEFORE=$(xcrun simctl ui "$DEV" content_size)
echo "content_size before: $BEFORE"
cd apps/example
bun run test:ios --device "$DEV" text-dynamic-type > "$EV/harness.log" 2>&1
RC=$?
cd ../..
grep -E '✓|✗|pass|fail|Fail|Pass|Error|expected|Expected|tests?' "$EV/harness.log" | grep -v '^\s*$' | tail -40
echo "harness exit code: $RC"
sleep 2
AFTER=$(xcrun simctl ui "$DEV" content_size)
echo "content_size after: $AFTER"
if [ "$BEFORE" != "$AFTER" ]; then echo 'RESTORE MISMATCH: simulator text size was not restored'; fi
if [ $RC -ne 0 ]; then echo '--- last 60 lines of harness.log ---'; tail -60 "$EV/harness.log"; fi
exit $RC
