set -o pipefail
mkdir -p "$EVIDENCE_DIR"
xcodebuild -version | tee "$EVIDENCE_DIR/xcode.txt"
xcodebuild -showsdks 2>/dev/null | grep -i iphonesimulator | tee -a "$EVIDENCE_DIR/xcode.txt"
read runtime devtype version < <(xcrun simctl list runtimes -j | python3 -I review-tmp/pick_sim.py)
echo "Simulator runtime: $runtime ($version) device type: $devtype"
cd apps/example
bun run nitro-ui ios --build-only > "$EVIDENCE_DIR/build.log" 2>&1 || { echo 'BUILD FAILED'; grep -E 'error:' "$EVIDENCE_DIR/build.log" | head -20; tail -40 "$EVIDENCE_DIR/build.log"; exit 1; }
echo 'Build OK'
device=$(xcrun simctl create "Nitro UI Review Harness" "$devtype" "$runtime")
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1; xcrun simctl delete "$device"' EXIT
NO_COLOR=1 bun run test:ios --skip-build --device "$device" tab-search image-hidden-screen > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
grep -E 'PROBE|✓|✕|○|passed|failed|Expected|Received|disconnected|stopped responding' "$EVIDENCE_DIR/harness.log" | head -60
echo "harness exit: $status"
exit $status