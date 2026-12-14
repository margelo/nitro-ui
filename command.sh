set +e
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
ROOT=$(pwd)
GH="${GRADLE_USER_HOME:-$HOME/.gradle}"
cd apps/example/android
status=1
for attempt in 1 2 3; do
  extra=""
  if [ $attempt -ge 2 ]; then
    rm -f "$GH/init.d/maven-central-mirror.init.gradle"
    extra="--refresh-dependencies"
  fi
  ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.AnimatorCompletionTest' $extra > "$EV/gradle-$attempt.log" 2>&1
  status=$?
  echo "attempt $attempt gradle exit: $status"
  cp "$EV/gradle-$attempt.log" "$EV/gradle.log"
  if grep -qE 'Could not resolve|Could not GET|Could not download|timed out|Connection reset' "$EV/gradle-$attempt.log"; then
    grep -E 'Could not (resolve|GET|download)|Received status|timed out' "$EV/gradle-$attempt.log" | sort -u | head -8
    sleep 20
    continue
  fi
  break
done
cd "$ROOT"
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
grep -E '^e: |FAILED|BUILD (SUCCESSFUL|FAILED)|What went wrong' -A4 "$EV/gradle.log" | head -50
exit $status