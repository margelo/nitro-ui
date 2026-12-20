cd border-fixture
mkdir -p "$EVIDENCE_DIR"
UDID=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print(next(x["udid"] for k,v in d.items() if "iOS" in k for x in v if x["name"].startswith("iPhone")))')
SCHEME=$(xcodebuild -list -json 2>/dev/null | python3 -I -c 'import json,sys; s=json.load(sys.stdin).get("workspace",{}).get("schemes",[]); print(next((x for x in s if x.endswith("-Package")), s[0] if s else "Lib"))')
echo "scheme=$SCHEME device=$UDID"
xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -resultBundlePath "$EVIDENCE_DIR/result.xcresult" > "$EVIDENCE_DIR/xcodebuild.log" 2>&1
code=$?
grep -E 'RESULT|error:|Test Case|XCTAssert|TEST (SUCCEEDED|FAILED)' "$EVIDENCE_DIR/xcodebuild.log" | head -60
exit $code