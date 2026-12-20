EV="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$EV"
if [ -f glass-a11y-probe/BASE_MARKER ]; then echo 'base: no AccessibleEffectView; glass views are plain UIVisualEffectView (nothing to test)'; exit 0; fi
cmp packages/nitro-ui-glass/ios/GlassAccessibility.swift glass-a11y-probe/Sources/GlassA11y/GlassAccessibility.swift && echo 'source copied unmodified'
cd glass-a11y-probe
xcodebuild -list -json > "$EV/list.json" 2>"$EV/list.err"
SCHEME=$(python3 -I -c '
import json,sys
s=json.load(open(sys.argv[1]))
s=(s.get("workspace") or s.get("project") or {}).get("schemes",[])
print(s, file=sys.stderr)
p=[x for x in s if x.endswith("-Package")]
print((p or s)[0])
' "$EV/list.json")
echo "scheme $SCHEME"
xcodebuild -showdestinations -scheme "$SCHEME" > "$EV/dest.txt" 2>&1
UDID=$(python3 -I -c '
import re,sys
best=None
for line in open(sys.argv[1]):
  if "platform:iOS Simulator" not in line or "name:iPhone" not in line: continue
  m=re.search(r"id:([0-9A-F-]{36})",line); o=re.search(r"OS:(\d+)\.(\d+)",line)
  if not m or not o: continue
  v=(int(o.group(1)),int(o.group(2)))
  if best is None or v>best[0]: best=(v,m.group(1),line.strip())
print(best[1] if best else ""); print(best, file=sys.stderr)
' "$EV/dest.txt")
if [ -z "$UDID" ]; then echo 'no eligible iOS simulator destination'; tail -20 "$EV/dest.txt"; exit 2; fi
echo "simulator $UDID"
xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -resultBundlePath "$EV/result.xcresult" > "$EV/xcodebuild.log" 2>&1
rc=$?
grep -E "PROBE|Test Case .*(passed|failed|skipped)|error:|XCTAssert|Executed" "$EV/xcodebuild.log" | tail -60
if [ $rc -ne 0 ]; then echo '--- log tail ---'; tail -40 "$EV/xcodebuild.log"; fi
echo "exit=$rc"
exit $rc