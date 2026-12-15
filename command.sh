mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ModalEdgeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' -i > "$EVIDENCE_DIR/gradle.log" 2>&1; status=$?
cd ../../..
find . -path '*test-results*' -name 'TEST-*.xml' -newer packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/renderer/ModalEdgeTest.kt -exec cp {} "$EVIDENCE_DIR/" \;
grep -E 'MODAL_EDGE|PASSED|FAILED|AssertionError|ComparisonFailure|BUILD (SUCCESSFUL|FAILED)|tests completed' "$EVIDENCE_DIR/gradle.log" | head -60
exit $status