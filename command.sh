set +e
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
ROOT=$(pwd)
cd apps/example/android
status=1
for attempt in 1 2 3 4; do
  ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AnimatorSpringProbeTest' > "$EV/gradle-$attempt.log" 2>&1
  status=$?
  echo "attempt $attempt gradle exit: $status"
  cp "$EV/gradle-$attempt.log" "$EV/gradle.log"
  if grep -qE 'Could not resolve|Could not GET|Could not HEAD|Could not download|status code 429|timed out|Connection reset' "$EV/gradle-$attempt.log"; then
    grep -E 'Could not (resolve|GET|HEAD|download)|Received status|timed out' "$EV/gradle-$attempt.log" | sort -u | head -4
    sleep $((60 * attempt))
    continue
  fi
  break
done
cd "$ROOT"
find . -name 'TEST-*AnimatorSpringProbeTest*.xml' -not -path '*/node_modules/*' -exec cp {} "$EV/" \; 2>/dev/null
found=0
for f in "$EV"/TEST-*.xml; do
  [ -f "$f" ] || continue
  found=1
  grep -oE '<testsuite [^>]*>' "$f" | head -1
  grep -oE '(CONTROL_|PROBE_)[^&<]*' "$f"
  grep -oE 'failure message="[^"]*"' "$f" | head -20
done
echo "xml found: $found"
echo '--- gradle errors ---'
grep -E '^e: |FAILED|BUILD (SUCCESSFUL|FAILED)|What went wrong' -A4 "$EV/gradle.log" | head -40
exit $status