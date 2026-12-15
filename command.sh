mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ModalEdgeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' -i > "$EVIDENCE_DIR/gradle.log" 2>&1; status=$?
cd ../../..
find . -path '*test-results*' -name 'TEST-*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
grep -E 'MODAL_EDGE|PASSED|FAILED|AssertionError|ComparisonFailure|^e: |BUILD (SUCCESSFUL|FAILED)|tests completed' "$EVIDENCE_DIR/gradle.log" | head -60
exit $status