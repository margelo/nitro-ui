cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputSubmitTest' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
status=$?
cd ../../..
find . -path '*test-results/testDebugUnitTest/*TextInputSubmitTest*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
if ls "$EVIDENCE_DIR"/*.xml >/dev/null 2>&1; then
  grep -oE '<testsuite [^>]*>' "$EVIDENCE_DIR"/*.xml | head -2
  grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$EVIDENCE_DIR"/*.xml
else
  grep -E 'error:|e: |FAILED|What went wrong' -A3 "$EVIDENCE_DIR/gradle.log" | head -40
  tail -15 "$EVIDENCE_DIR/gradle.log"
fi
exit $status