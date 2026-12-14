set +e
set +o pipefail
mkdir -p "$EVIDENCE_DIR"
if [ ! -f packages/nitro-ui-navigation/android/src/main/java/com/margelo/nitro/navigation/StackAnimations.kt ]; then
  echo 'base: ScreenAnimation does not exist; nothing to compare'
  exit 0
fi
T=packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/navigation
cp .review/ReviewInterruptedAnimationTest.kt "$T/"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests com.margelo.nitro.navigation.StackAnimationTest --tests com.margelo.nitro.navigation.ReviewInterruptedAnimationTest --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1
rc=$?
cd ../../..
echo "gradle exit=$rc"
grep -E 'BUILD (SUCCESSFUL|FAILED)|tests completed|FAILED$|^e: |What went wrong' "$EVIDENCE_DIR/gradle.log" | head -25
if [ $rc -ne 0 ]; then echo '--- gradle log tail ---'; grep -v '^\s*at ' "$EVIDENCE_DIR/gradle.log" | tail -30; fi
CFG=$(grep '^configDirectory=' apps/example/.nitro/android/paths.properties 2>/dev/null | cut -d= -f2-)
echo "configDirectory=$CFG"
R="$CFG/runtime-build/test-results/testDebugUnitTest"
cp "$R"/TEST-*.xml "$EVIDENCE_DIR/" 2>/dev/null
if [ -z "$(ls "$EVIDENCE_DIR"/TEST-*.xml 2>/dev/null)" ]; then
  F=$(find apps packages -path '*test-results/testDebugUnitTest/TEST-*.xml' 2>/dev/null | head -5)
  for x in $F; do cp "$x" "$EVIDENCE_DIR/"; done
fi
for f in "$EVIDENCE_DIR"/TEST-*.xml; do
  [ -f "$f" ] || continue
  grep -o '<testsuite [^>]*>' "$f" | sed -E 's/ (timestamp|hostname|time)="[^"]*"//g'
  grep -o '<testcase name="[^"]*"' "$f"
  grep -o '<failure message="[^"]\{0,300\}' "$f"
  grep -h 'REVIEW' "$f" | head -8
done
exit $rc