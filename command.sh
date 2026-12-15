mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TestId*' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -path '*/test-results/testDebugUnitTest/TEST-*.xml' -not -path '*/node_modules/*' -exec cp {} "$EVIDENCE_DIR/" \;
echo "gradle exit=$status"
grep -hoE '<testcase name="[^"]*"|<failure message="[^"]{0,300}|REVIEW [^<]*' "$EVIDENCE_DIR"/TEST-*.xml 2>/dev/null | head -40
grep -E 'FAILED|BUILD|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -30
exit $status