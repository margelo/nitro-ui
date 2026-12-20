mkdir -p "$EVIDENCE_DIR"
ROOT=$(pwd)
cd border-fixture
UDID=$(cat /tmp/border_udid 2>/dev/null)
SCHEME=$(perl -e 'alarm shift; exec @ARGV' 300 xcodebuild -list -json 2>/dev/null | python3 -I -c 'import json,sys; s=json.load(sys.stdin).get("workspace",{}).get("schemes",[]); print(next((x for x in s if x.endswith("-Package")), s[0] if s else "Lib"))')
echo "scheme=$SCHEME device=$UDID"
COMMON=(-scheme "$SCHEME" -destination "platform=iOS Simulator,id=$UDID" -destination-timeout 120 -parallel-testing-enabled NO -derivedDataPath /tmp/border_dd)
echo '--- build-for-testing ---'
perl -e 'alarm shift; exec @ARGV' 1200 xcodebuild build-for-testing "${COMMON[@]}" > "$EVIDENCE_DIR/build.log" 2>&1
bcode=$?
echo "build exit $bcode"
if [ $bcode -ne 0 ]; then
  grep -E 'error:' "$EVIDENCE_DIR/build.log" | head -25
  tail -10 "$EVIDENCE_DIR/build.log"
  exit $bcode
fi
echo '--- test-without-building ---'
rm -rf "$EVIDENCE_DIR/result.xcresult"
perl -e 'alarm shift; exec @ARGV' 900 xcodebuild test-without-building "${COMMON[@]}" -resultBundlePath "$EVIDENCE_DIR/result.xcresult" > "$EVIDENCE_DIR/test.log" 2>&1
code=$?
echo "test exit $code"
grep -E 'RESULT|error:|Test Case|TEST (EXECUTE )?(SUCCEEDED|FAILED)' "$EVIDENCE_DIR/test.log" | head -40
python3 -I "$ROOT/border-helpers/junit.py" "$EVIDENCE_DIR/test.log" "$EVIDENCE_DIR/junit.xml"
if ! grep -q 'Test Case' "$EVIDENCE_DIR/test.log"; then
  echo 'no test cases ran; diagnostics:'
  grep -iE 'error|fail|crash|fatal|denied|unable|timed out' "$EVIDENCE_DIR/test.log" | head -20
  tail -15 "$EVIDENCE_DIR/test.log"
fi
exit $code