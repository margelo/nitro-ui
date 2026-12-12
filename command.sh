mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
if [ -f ../../../packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/renderer/ViewStateLayoutPassTest.kt ]; then FILTER="--tests com.margelo.nitro.renderer.ViewStateLayoutPassTest --tests com.margelo.nitro.renderer.LayoutPassCrossCheckTest"; else FILTER="--tests com.margelo.nitro.renderer.LayoutPassCrossCheckTest"; fi
./gradlew :runtime:testDebugUnitTest $FILTER --continue > "$EVIDENCE_DIR/gradle-filtered.log" 2>&1; rc1=$?
echo "filtered exit=$rc1"
cd ../../..
find . -path '*test-results*' -name 'TEST-*.xml' -newer package.json 2>/dev/null | while read f; do cp "$f" "$EVIDENCE_DIR/"; done
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] && grep -o '<testsuite [^>]*' "$f" | head -1; grep -A2 '<failure' "$f" | grep -o 'message="[^"]*"' ; done
tail -n 25 "$EVIDENCE_DIR/gradle-filtered.log" | grep -E 'FAILED|BUILD|tests completed|error:|^e: ' || true
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --continue > "$EVIDENCE_DIR/gradle-full.log" 2>&1; rc2=$?
echo "full suite exit=$rc2"
grep -E 'FAILED|BUILD|tests completed' "$EVIDENCE_DIR/gradle-full.log" | tail -n 15
exit $rc1