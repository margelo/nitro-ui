mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ScrollViewRefreshTest' --tests 'com.margelo.nitro.renderer.ScrollViewTest' --tests 'com.margelo.nitro.renderer.GesturesInScrollViewTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -path '*test-results/testDebugUnitTest*' -name '*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
echo "gradle exit: $status"
grep -E 'error:|e: |FAILED|BUILD|tests completed' "$EVIDENCE_DIR/gradle.log" | head -40
for f in "$EVIDENCE_DIR"/TEST-*.xml; do [ -f "$f" ] || continue; grep -o '<testsuite [^>]*' "$f" | grep -oE 'name="[^"]*"|tests="[0-9]+"|failures="[0-9]+"|errors="[0-9]+"' | tr '\n' ' '; echo; grep -A2 '<failure' "$f" | head -30; done
cd packages/nitro-ui-renderer && bun test --isolate > "$EVIDENCE_DIR/bun.log" 2>&1; echo "bun exit: $?"; tail -5 "$EVIDENCE_DIR/bun.log"
exit $status