set +e
cd apps/example/android
status=0
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputSubmitTest' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1 || status=$?
cd ../../..
echo "gradle exit: $status"
find . -path '*test-results/testDebugUnitTest/*TextInputSubmitTest*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
if ls "$EVIDENCE_DIR"/*.xml >/dev/null 2>&1; then
  grep -ohE '<testsuite [^>]*>' "$EVIDENCE_DIR"/*.xml | head -2
  grep -ohE '<testcase name="[^"]*"|<failure message="[^"]{0,400}' "$EVIDENCE_DIR"/*.xml
else
  grep -E '^e: |error:|FAILED|What went wrong' -A4 "$EVIDENCE_DIR/gradle.log" | head -50
  echo '--- tail ---'
  tail -25 "$EVIDENCE_DIR/gradle.log"
fi
exit $status