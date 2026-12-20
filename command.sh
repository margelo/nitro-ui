set +e
mkdir -p "$EVIDENCE_DIR"
ROOT=$(pwd)
status=0
for attempt in 1 2 3 4 5 6; do
  status=0
  (cd apps/example/android && ./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ScrollViewSheetChildTest' > "$EVIDENCE_DIR/gradle-$attempt.log" 2>&1) || status=$?
  cp "$EVIDENCE_DIR/gradle-$attempt.log" "$EVIDENCE_DIR/gradle.log"
  if [ $status != 0 ] && grep -qE 'status code 429|Could not resolve all artifacts for configuration .classpath' "$EVIDENCE_DIR/gradle.log"; then echo "attempt $attempt hit dependency fetch error, retrying"; sleep $((attempt * 90)); continue; fi
  break
done
echo "gradle exit: $status"
find "$ROOT" -path '*test-results/testDebugUnitTest*' -name 'TEST-*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null || true
grep -E '^e: |error:|FAILED|BUILD (SUCCESSFUL|FAILED)|tests completed|What went wrong' "$EVIDENCE_DIR/gradle.log" | head -20 || true
found=0
for f in "$EVIDENCE_DIR"/TEST-*.xml; do
  [ -f "$f" ] || continue
  found=1
  grep -o '<testsuite [^>]*' "$f" | grep -oE 'name="[^"]*"|tests="[0-9]+"|failures="[0-9]+"|errors="[0-9]+"' | tr '\n' ' '; echo
  grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$f" | head -20
done
if [ $found = 0 ]; then echo '--- no test XML; gradle log tail ---'; tail -30 "$EVIDENCE_DIR/gradle.log"; fi
exit $status