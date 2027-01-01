set -e
xcodebuild -version
xcrun simctl list runtimes available
cd apps/example
sim=$(xcrun simctl list devices available --json | python3 -c 'import sys,json; data=json.load(sys.stdin)["devices"]; options=[(int(k.split(".iOS-")[1].split("-")[0]),d["name"],d["udid"]) for k,ds in data.items() if ".iOS-" in k for d in ds if d["name"].startswith("iPhone") and "Duo" not in d["name"] and "SE" not in d["name"]];print(sorted(options)[0][2])')
echo "iOS simulator: $sim"
status=0
bun run test:ios --device "$sim" 'review-bar-insets|navigation-custom-tabs' > "$EVIDENCE_DIR/test-ios.log" 2>&1 || status=$?
grep -E 'error:|height=|failed|passed|custom-tabs|review-bar-insets' "$EVIDENCE_DIR/test-ios.log" | tail -35 | cut -c1-250
tail -50 "$EVIDENCE_DIR/test-ios.log" | cut -c1-250
exit "$status"