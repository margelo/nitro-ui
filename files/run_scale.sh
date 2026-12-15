#!/bin/bash
set -o pipefail
mkdir -p "$EVIDENCE_DIR"
UDID=$(xcrun simctl list devices available -j | python3 -c 'import json,sys
d=json.load(sys.stdin)["devices"]
for rt in sorted(d, reverse=True):
  if "iOS" not in rt: continue
  for dev in d[rt]:
    if dev["name"].startswith("iPhone"):
      print(dev["udid"]); sys.exit(0)')
echo "simulator: $UDID"
xcrun simctl list devices | grep "$UDID" | head -1
SCHEME=$(xcodebuild -list -json 2>/dev/null | python3 -c 'import json,sys
d=json.load(sys.stdin)
s=(d.get("workspace") or d.get("project") or {}).get("schemes",[])
pick=[x for x in s if x.endswith("-Package")] or [x for x in s if "LayoutScaleTests" in x] or s
print(pick[0] if pick else "ScaleFixture")')
echo "scheme: $SCHEME"
xcodebuild test -scheme "$SCHEME" -destination "platform=iOS Simulator,id=$UDID" -resultBundlePath "$EVIDENCE_DIR/scale.xcresult" > "$EVIDENCE_DIR/xcodebuild.log" 2>&1
CODE=$?
grep -E 'SCALE:|Test Case .*(passed|failed)|error:|XCTAssert|Executed' "$EVIDENCE_DIR/xcodebuild.log" | head -60
if [ $CODE -ne 0 ]; then tail -40 "$EVIDENCE_DIR/xcodebuild.log"; fi
echo "exit=$CODE"
exit $CODE
