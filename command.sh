mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
mkdir -p "$EVIDENCE_DIR/xml"
find . -path '*test-results/testDebugUnitTest*' -name '*.xml' -exec cp {} "$EVIDENCE_DIR/xml/" \;
echo "gradle exit=$status"
for f in "$EVIDENCE_DIR"/xml/*.xml; do grep -o '<testsuite [^>]*' "$f" | grep -o 'name="[^"]*" tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"'; done
grep -h -A3 '<failure' "$EVIDENCE_DIR"/xml/*.xml | head -40
grep -h 'EDGE ' "$EVIDENCE_DIR"/xml/*.xml | head -20
tail -30 "$EVIDENCE_DIR/gradle.log"
exit $status