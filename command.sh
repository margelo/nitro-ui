set +e
mkdir -p "$EVIDENCE_DIR"
ROOT=$(pwd)
cat apps/example/.nitro/android/paths.properties 2>&1 | head -5
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TestId*' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd "$ROOT"
find . -path '*/test-results/testDebugUnitTest/TEST-*TestId*.xml' -not -path '*/node_modules/*' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
echo "gradle exit=$status"
grep -hoE '<testcase name="[^"]*"|<failure message="[^"]{0,300}|REVIEW [^<]*' "$EVIDENCE_DIR"/TEST-*.xml 2>/dev/null | head -40
grep -E 'FAILED|BUILD (SUCCESSFUL|FAILED)|^e: |error:|What went wrong' -A2 "$EVIDENCE_DIR/gradle.log" | head -40
exit $status