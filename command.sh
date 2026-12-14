mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AnimatorCompletionTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -name 'TEST-*AnimatorCompletionTest*.xml' -not -path '*/node_modules/*' -exec cp {} "$EVIDENCE_DIR/" \;
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] && grep -oE '<testsuite [^>]*>' "$f" && grep -A3 '<failure' "$f" | head -40; done
grep -E 'error:|^e: |FAILED|BUILD' "$EVIDENCE_DIR/gradle.log" | head -30
echo "gradle exit: $status"
exit $status