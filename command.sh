set -o pipefail
EV="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$EV"
cmp packages/nitro-ui-glass/ios/GlassAccessibility.swift glass-a11y-probe/Sources/GlassA11y/GlassAccessibility.swift && echo 'source copied unmodified'
cd glass-a11y-probe
UDID=$(xcrun simctl list devices available -j | python3 -I -c '
import json,sys,re
d=json.load(sys.stdin)["devices"]
best=None
for rt,devs in d.items():
  m=re.search(r"iOS-(\d+)-(\d+)",rt)
  if not m: continue
  v=(int(m.group(1)),int(m.group(2)))
  for x in devs:
    if x.get("isAvailable") and x["name"].startswith("iPhone"):
      if best is None or v>best[0]: best=(v,x["udid"],x["name"])
print(best[1]); print(best, file=sys.stderr)
')
echo "simulator $UDID"
SCHEME=$(xcodebuild -list -json 2>/dev/null | python3 -I -c '
import json,sys
s=json.load(sys.stdin)["workspace"]["schemes"]
p=[x for x in s if x.endswith("-Package")]
print((p or s)[0])
')
echo "scheme $SCHEME"
xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -resultBundlePath "$EV/result.xcresult" > "$EV/xcodebuild.log" 2>&1
rc=$?
grep -E "PROBE|Test Case .*(passed|failed|skipped)|error:|XCTAssert|Executed" "$EV/xcodebuild.log" | tail -60
echo "exit=$rc"
exit $rc