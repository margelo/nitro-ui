set +e
mkdir -p "$EVIDENCE_DIR"
xcodebuild -version | tee "$EVIDENCE_DIR/xcode.txt"
read runtime devtype version < <(xcrun simctl list runtimes -j | python3 -I review-tmp/pick_sim.py)
echo "Simulator runtime: $runtime ($version) device type: $devtype"
cd apps/example
bun run nitro-ui ios --build-only > "$EVIDENCE_DIR/build.log" 2>&1
if [ $? -ne 0 ]; then echo 'BUILD FAILED'; grep -E 'error:' "$EVIDENCE_DIR/build.log" | head -20; tail -40 "$EVIDENCE_DIR/build.log"; exit 1; fi
echo 'Build OK'
device=$(xcrun simctl create "Nitro UI Review Harness" "$devtype" "$runtime" 2> "$EVIDENCE_DIR/simctl.err")
if [ -z "$device" ]; then echo 'SIMCTL CREATE FAILED'; cat "$EVIDENCE_DIR/simctl.err"; exit 1; fi
echo "device: $device"
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1; xcrun simctl delete "$device"' EXIT
NO_COLOR=1 bun run test:ios --skip-build --device "$device" tab-search image-hidden-screen > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
echo "harness exit: $status"
echo '--- filtered ---'
grep -E 'PROBE|✓|✕|○|passed|failed|Expected|Received|disconnected|stopped responding|crash|Error' "$EVIDENCE_DIR/harness.log" | head -60
echo '--- tail ---'
tail -40 "$EVIDENCE_DIR/harness.log"
echo '--- crash reports ---'
ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i -E 'nitro|example' | head -5
f=$(ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i -E 'nitro|example' | head -1)
if [ -n "$f" ]; then cp ~/Library/Logs/DiagnosticReports/"$f" "$EVIDENCE_DIR/"; grep -E 'exception|Exception|termination|"symbol"' ~/Library/Logs/DiagnosticReports/"$f" | head -20; fi
exit $status