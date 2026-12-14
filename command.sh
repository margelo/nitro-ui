set -uo pipefail
mkdir -p "$EVIDENCE_DIR"
T=packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/navigation
if [ -f packages/nitro-ui-navigation/android/src/main/java/com/margelo/nitro/navigation/StackAnimations.kt ]; then
  cp .review/ReviewInterruptedAnimationTest.kt "$T/"
  FILTER="--tests com.margelo.nitro.navigation.StackAnimationTest --tests com.margelo.nitro.navigation.ReviewInterruptedAnimationTest --tests com.margelo.nitro.navigation.PredictiveBackTest"
else
  echo 'base: no ScreenAnimation, running PredictiveBackTest only'
  FILTER="--tests com.margelo.nitro.navigation.PredictiveBackTest"
fi
(cd apps/example/android && ./gradlew :runtime:testDebugUnitTest $FILTER --console=plain) > "$EVIDENCE_DIR/gradle.log" 2>&1
rc=$?
find . -path '*test-results*' -name 'TEST-*.xml' -exec cp {} "$EVIDENCE_DIR/" \; 2>/dev/null
grep -E 'BUILD (SUCCESSFUL|FAILED)|tests completed|FAILED|error:|e: ' "$EVIDENCE_DIR/gradle.log" | head -40
for f in "$EVIDENCE_DIR"/TEST-*.xml; do
  [ -f "$f" ] || continue
  grep -o '<testsuite [^>]*>' "$f" | sed -E 's/ (timestamp|hostname)="[^"]*"//g'
  grep -o '<testcase name="[^"]*"' "$f"
  grep -A4 '<failure' "$f" | head -30
  grep -h 'REVIEW' "$f" | head -20
done
echo "gradle exit=$rc"
exit $rc