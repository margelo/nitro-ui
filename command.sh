mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1; status=$?
cd ../../..
find . -path '*test-results/testDebugUnitTest/*.xml' -exec cp {} "$EVIDENCE_DIR" \; 2>/dev/null
for f in "$EVIDENCE_DIR"/TEST-*.xml; do grep -o '<testsuite name="[^"]*" tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"' "$f"; done
grep -h -A3 '<failure' "$EVIDENCE_DIR"/TEST-*.xml | head -40
tail -25 "$EVIDENCE_DIR/gradle.log"
exit $status