set +e
EV="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$EV"
if [ -f glass-a11y-probe/BASE_MARKER ]; then echo 'base: no AccessibleEffectView; glass views are plain UIVisualEffectView (nothing to test)'; exit 0; fi
cmp packages/nitro-ui-glass/ios/GlassAccessibility.swift glass-a11y-probe/Sources/GlassA11y/GlassAccessibility.swift && echo 'source copied unmodified'
xcrun simctl list runtimes -j > "$EV/runtimes.json" 2>"$EV/runtimes.err"
read RT DT < <(python3 -I -c '
import json,sys
r=[x for x in json.load(open(sys.argv[1])).get("runtimes",[]) if x.get("platform")=="iOS" and x.get("isAvailable")]
r.sort(key=lambda x:[int(p) for p in x["version"].split(".") if p.isdigit()])
if not r: print("", ""); sys.exit()
rt=r[-1]
ds=[d["identifier"] for d in rt.get("supportedDeviceTypes",[]) if d.get("productFamily")=="iPhone"]
print(rt["identifier"], ds[-1] if ds else "com.apple.CoreSimulator.SimDeviceType.iPhone-17")
' "$EV/runtimes.json")
if [ -z "$RT" ]; then RT=com.apple.CoreSimulator.SimRuntime.iOS-27-0; DT=com.apple.CoreSimulator.SimDeviceType.iPhone-17; echo 'no runtime parsed; trying smoke-workflow defaults'; fi
echo "runtime $RT devicetype $DT"
UDID=$(xcrun simctl create "GlassA11yProbe" "$DT" "$RT" 2>"$EV/create.err")
if [ -z "$UDID" ]; then echo 'simctl create failed'; tail -5 "$EV/create.err"; exit 2; fi
trap 'xcrun simctl shutdown "$UDID" >/dev/null 2>&1; xcrun simctl delete "$UDID" >/dev/null 2>&1' EXIT
echo "simulator $UDID"
xcrun simctl bootstatus "$UDID" -b > "$EV/boot.log" 2>&1 || { echo 'boot failed'; tail -5 "$EV/boot.log"; }
cd glass-a11y-probe || exit 3
rc=0
xcodebuild test -scheme GlassA11yProbe-Package -destination "platform=iOS Simulator,id=$UDID" -resultBundlePath "$EV/result.xcresult" > "$EV/xcodebuild.log" 2>&1 || rc=$?
echo "--- summary ---"
grep -E "PROBE|Test Case .*(passed|failed|skipped)|: error:|error: |XCTAssert|Executed|fatal|Fatal|crash|\*\* (TEST|BUILD)" "$EV/xcodebuild.log" | sort -u | head -80
if [ $rc -ne 0 ]; then echo '--- log tail ---'; tail -30 "$EV/xcodebuild.log"; fi
echo "exit=$rc"
exit $rc