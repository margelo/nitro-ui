set +e
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
ROOT=$(pwd)
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AnimatorCompletionTest' > "$EV/gradle.log" 2>&1
status=$?
cd "$ROOT"
echo "gradle exit: $status"
find . -name 'TEST-*AnimatorCompletionTest*.xml' -not -path '*/node_modules/*' -exec cp {} "$EV/" \; 2>/dev/null
found=0
for f in "$EV"/TEST-*.xml; do
  [ -f "$f" ] || continue
  found=1
  grep -oE '<testsuite [^>]*>' "$f" | head -1
  grep -oE '<testcase name="[^"]*"' "$f"
  grep -oE '(CONTROL_|PROBE_)[^&<]*' "$f"
  grep -B1 '<failure' "$f" | grep -oE '<testcase name="[^"]*"|failure message="[^"]*"' | head -30
done
echo "xml found: $found"
echo '--- gradle errors ---'
grep -E '^e: |FAILED|BUILD (SUCCESSFUL|FAILED)|What went wrong' -A2 "$EV/gradle.log" | head -40
exit $status