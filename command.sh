set -u
mkdir -p "$EVIDENCE_DIR"
if [ ! -f packages/nitro-ui-navigation/android/src/main/java/com/margelo/nitro/navigation/StackAnimations.kt ]; then
  echo 'base: ScreenAnimation does not exist; nothing to compare'
  exit 0
fi
T=packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/navigation
cp .review/ReviewInterruptedAnimationTest.kt "$T/"
(cd apps/example/android && ./gradlew :runtime:testDebugUnitTest --tests com.margelo.nitro.navigation.StackAnimationTest --tests com.margelo.nitro.navigation.ReviewInterruptedAnimationTest --console=plain) > "$EVIDENCE_DIR/gradle.log" 2>&1
rc=$?
echo "gradle exit=$rc"
grep -E 'BUILD (SUCCESSFUL|FAILED)|tests completed|> Task :runtime:testDebugUnitTest|^e: ' "$EVIDENCE_DIR/gradle.log" | head -15
CFG=$(grep '^configDirectory=' apps/example/.nitro/android/paths.properties | cut -d= -f2-)
echo "configDirectory=$CFG"
R="$CFG/runtime-build/test-results/testDebugUnitTest"
ls "$R" 2>&1 | head -10
cp "$R"/TEST-*.xml "$EVIDENCE_DIR/" 2>/dev/null || true
for f in "$EVIDENCE_DIR"/TEST-*.xml; do
  [ -f "$f" ] || continue
  grep -o '<testsuite [^>]*>' "$f" | sed -E 's/ (timestamp|hostname|time)="[^"]*"//g'
  grep -o '<failure message="[^"]\{0,300\}' "$f" || true
  grep -h 'REVIEW' "$f" | head -8 || true
done
exit $rc