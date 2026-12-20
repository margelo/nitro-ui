cd border-fixture
mkdir -p "$EVIDENCE_DIR"
UDID=$(cat /tmp/border_udid 2>/dev/null)
if [ -z "$UDID" ]; then UDID=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print(next(x["udid"] for k,v in d.items() if "iOS" in k for x in v if x["name"].startswith("iPhone")))'); fi
SCHEME=$(xcodebuild -list -json 2>/dev/null | python3 -I -c 'import json,sys; s=json.load(sys.stdin).get("workspace",{}).get("schemes",[]); print(next((x for x in s if x.endswith("-Package")), s[0] if s else "Lib"))')
echo "scheme=$SCHEME device=$UDID"
run() {
  rm -rf "$EVIDENCE_DIR/result$1.xcresult"
  xcodebuild test -scheme "$SCHEME" -destination "id=$UDID" -resultBundlePath "$EVIDENCE_DIR/result$1.xcresult" > "$EVIDENCE_DIR/xcodebuild$1.log" 2>&1
}
run 1; code=$?
if [ $code -ne 0 ] && ! grep -q 'Test Case' "$EVIDENCE_DIR/xcodebuild1.log"; then
  echo "first attempt exit $code without test cases; diagnostics:"
  grep -iE 'error|fail|crash|fatal|denied|unable' "$EVIDENCE_DIR/xcodebuild1.log" | head -25
  tail -15 "$EVIDENCE_DIR/xcodebuild1.log"
  echo '--- retry ---'
  run 2; code=$?
  LOG="$EVIDENCE_DIR/xcodebuild2.log"
else
  LOG="$EVIDENCE_DIR/xcodebuild1.log"
fi
grep -E 'RESULT|error:|Test Case|XCTAssert|TEST (SUCCEEDED|FAILED)' "$LOG" | head -60
if [ $code -ne 0 ] && ! grep -q 'Test Case' "$LOG"; then
  echo 'no test cases ran; log diagnostics:'
  grep -iE 'error|fail|crash|fatal|denied|unable' "$LOG" | head -25
  tail -25 "$LOG"
fi
exit $code