set +e
mkdir -p "$EVIDENCE_DIR"
repo=$(pwd)
bash scripts/android/setup-maven-mirror.sh >/dev/null 2>&1
init="$repo/scripts/android/maven-central-mirror.init.gradle"
cd apps/example/android
status=1
for attempt in 1 2 3; do
  ./gradlew --init-script "$init" :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.WindowDeferredShowTest' --console=plain > "$EVIDENCE_DIR/gradle-$attempt.log" 2>&1
  status=$?
  cp "$EVIDENCE_DIR/gradle-$attempt.log" "$EVIDENCE_DIR/gradle.log"
  if [ $status -eq 0 ] || ! grep -q 'status code 429' "$EVIDENCE_DIR/gradle.log"; then break; fi
  echo "attempt $attempt hit 429, retrying"; sleep 30
done
cd "$repo"
xml=$(find . -path '*test-results*' -name '*WindowDeferredShowTest*.xml' 2>/dev/null | head -1)
if [ -n "$xml" ]; then cp "$xml" "$EVIDENCE_DIR/"; grep -E '<testsuite |<testcase|<failure' "$xml" | cut -c1-400; else echo 'No test XML found'; fi
echo '--- compile errors / failures ---'
grep -E '^e: |What went wrong|FAILED|> Task .*FAILED' "$EVIDENCE_DIR/gradle.log" | head -n 30 | cut -c1-400
echo '--- gradle tail ---'
tail -n 20 "$EVIDENCE_DIR/gradle.log" | cut -c1-300
echo "gradle exit: $status"
exit $status