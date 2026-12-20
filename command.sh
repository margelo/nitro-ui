set +e
mkdir -p "$EVIDENCE_DIR"
read runtime devtype version < <(xcrun simctl list runtimes -j | python3 -I review-tmp/pick_sim.py)
echo "Simulator runtime: $runtime ($version) device type: $devtype"
cd apps/example
bun run nitro-ui ios --build-only > "$EVIDENCE_DIR/build.log" 2>&1
if [ $? -ne 0 ]; then echo 'BUILD FAILED'; grep -E 'error:' "$EVIDENCE_DIR/build.log" | head -20; tail -30 "$EVIDENCE_DIR/build.log"; exit 1; fi
echo 'Build OK'
device=$(xcrun simctl create "Nitro UI Review Harness" "$devtype" "$runtime" 2> "$EVIDENCE_DIR/simctl.err")
if [ -z "$device" ]; then echo 'SIMCTL CREATE FAILED'; cat "$EVIDENCE_DIR/simctl.err"; exit 1; fi
echo "device: $device"
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1; xcrun simctl delete "$device"' EXIT
NO_COLOR=1 bun run test:ios --skip-build --device "$device" tab-probe-a > "$EVIDENCE_DIR/harness-a.log" 2>&1
sa=$?
NO_COLOR=1 bun run test:ios --skip-build --device "$device" tab-probe-b > "$EVIDENCE_DIR/harness-b.log" 2>&1
sb=$?
echo "harness A exit: $sa, B exit: $sb"
for f in a b; do echo "--- probe $f ---"; grep -E 'PROBE|✓|✕|Expected|Received|disconnected|Tests ' "$EVIDENCE_DIR/harness-$f.log" | head -30; done
echo '--- device log (exceptions) ---'
xcrun simctl spawn "$device" log show --last 15m --style compact --predicate 'eventMessage CONTAINS[c] "exception" OR eventMessage CONTAINS[c] "Terminating" OR eventMessage CONTAINS[c] "fatal" OR eventMessage CONTAINS[c] "UITab"' > "$EVIDENCE_DIR/device-log.txt" 2>&1
grep -i -E 'Terminating app|NSInternalInconsistency|NSInvalidArgument|Fatal error|reason' "$EVIDENCE_DIR/device-log.txt" | head -15
echo '--- crash reports ---'
ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | head -5
f=$(ls -t ~/Library/Logs/DiagnosticReports/*.ips 2>/dev/null | head -1)
if [ -n "$f" ]; then cp "$f" "$EVIDENCE_DIR/"; grep -o -E '"(reason|type|signal|exception)"[^,]{0,200}' "$f" | head -10; fi
if [ $sa -ne 0 ] || [ $sb -ne 0 ]; then exit 1; fi
exit 0