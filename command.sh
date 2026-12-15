set +e
repo=$(pwd)
init="$repo/scripts/android/maven-central-mirror.init.gradle"
bash scripts/android/setup-maven-mirror.sh
echo "GRADLE_USER_HOME=${GRADLE_USER_HOME:-unset} HOME=$HOME"
cd apps/example/android
status=1
for attempt in 1 2 3; do
  ./gradlew --init-script "$init" :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputSubmitTest' --console=plain > "$EVIDENCE_DIR/gradle-$attempt.log" 2>&1
  status=$?
  cp "$EVIDENCE_DIR/gradle-$attempt.log" "$EVIDENCE_DIR/gradle.log"
  if [ $status -eq 0 ] || ! grep -q '429' "$EVIDENCE_DIR/gradle.log"; then break; fi
  echo "attempt $attempt hit HTTP 429, retrying"
  sleep 45
done
cd "$repo"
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