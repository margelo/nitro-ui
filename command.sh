set -e
xcodebuild -version
xcrun simctl list runtimes available | grep '^iOS '
sim=$(xcrun simctl list devices available --json | python3 -c 'import sys,json; data=json.load(sys.stdin)["devices"]; print(sorted((tuple(int(x) for x in k.split(".iOS-")[1].split("-")[:2]),d["name"],d["udid"]) for k,ds in data.items() if ".iOS-" in k for d in ds if d["name"].startswith("iPhone") and "Duo" not in d["name"] and "SE" not in d["name"])[0][2])')
echo "Testing on $sim"
cd apps/example
result=0
bun run test:ios --device "$sim" --launch-timeout 240000 'review-insets|navigation-custom-tabs' > "$EVIDENCE_DIR/test-ios.log" 2>&1 || result=$?
grep -E 'error:|requested=|failed|passed|custom-tabs|review-insets|BUILD SUCCEEDED' "$EVIDENCE_DIR/test-ios.log" | tail -50 | cut -c1-240
tail -32 "$EVIDENCE_DIR/test-ios.log" | cut -c1-240
exit "$result"