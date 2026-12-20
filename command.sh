set +e
mkdir -p "$EVIDENCE_DIR"
ROOT=$(pwd)
status=0
(cd apps/example/android && ./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ScrollViewRefreshTest' --tests 'com.margelo.nitro.renderer.ScrollViewTest' --tests 'com.margelo.nitro.renderer.GesturesInScrollViewTest' > "$EVIDENCE_DIR/gradle.log" 2>&1) || status=$?
echo "gradle exit: $status"
find "$ROOT" -path '*test-results/testDebugUnitTest*' -name 'TEST-*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null || true
grep -E '^e: |error:|FAILED|BUILD (SUCCESSFUL|FAILED)|tests completed|What went wrong' "$EVIDENCE_DIR/gradle.log" | head -30 || true
found=0
for f in "$EVIDENCE_DIR"/TEST-*.xml; do
  [ -f "$f" ] || continue
  found=1
  grep -o '<testsuite [^>]*' "$f" | grep -oE 'name="[^"]*"|tests="[0-9]+"|failures="[0-9]+"|errors="[0-9]+"' | tr '\n' ' '; echo
  grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$f" | head -40
done
if [ $found = 0 ]; then echo '--- no test XML; gradle log tail ---'; tail -40 "$EVIDENCE_DIR/gradle.log"; fi
(cd packages/nitro-ui-renderer && bun test --isolate > "$EVIDENCE_DIR/bun.log" 2>&1); echo "bun exit: $?"; tail -5 "$EVIDENCE_DIR/bun.log"
exit $status