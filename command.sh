cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AccessibilityHintTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
grep -E 'FAILED|tests completed|BUILD|error:|e: |What went wrong' -A2 "$EVIDENCE_DIR/gradle.log" | head -40
for f in $(find . -name 'TEST-com.margelo.nitro.renderer.Accessibility*.xml' 2>/dev/null); do
  cp "$f" "$EVIDENCE_DIR/"
  grep -oE '<testsuite [^>]*>|<testcase name="[^"]*"|<failure message="[^"]{0,300}|HINTPROBE[^<]*' "$f"
done
exit $status