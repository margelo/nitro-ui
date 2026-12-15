mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AriaHiddenProbeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -path '*test-results*' -name 'TEST-com.margelo.nitro.renderer.A*.xml' -exec cp {} "$EVIDENCE_DIR/" \;
grep -hE '<testsuite |<testcase|<failure|PROBE' "$EVIDENCE_DIR"/TEST-*.xml 2>/dev/null | cut -c1-300
tail -n 25 "$EVIDENCE_DIR/gradle.log"
exit $status