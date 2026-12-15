repo=$(pwd)
cd apps/example/android
ps=0
./gradlew :runtime:prepareRobolectricSdk --console=plain --stacktrace > "$EVIDENCE_DIR/prepare1.log" 2>&1 || ps=$?
if [ $ps -ne 0 ]; then
  echo "prepareRobolectricSdk with mirror failed ($ps):"
  sed -n '/What went wrong/,/Try:/p' "$EVIDENCE_DIR/prepare1.log" | head -25
  rm -f "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/maven-central-mirror.init.gradle"
  ps=0
  ./gradlew :runtime:prepareRobolectricSdk --console=plain --stacktrace > "$EVIDENCE_DIR/prepare2.log" 2>&1 || ps=$?
  echo "prepareRobolectricSdk without mirror exit $ps"
  [ $ps -ne 0 ] && sed -n '/What went wrong/,/Try:/p' "$EVIDENCE_DIR/prepare2.log" | head -25
fi
status=0
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.BoxShadowRenderer*' --console=plain > "$EVIDENCE_DIR/gradle.log" 2>&1 || status=$?
cd "$repo"
mkdir -p "$EVIDENCE_DIR/xml"
find . -path ./node_modules -prune -o -name 'TEST-com.margelo.nitro.renderer.BoxShadowRenderer*.xml' -print 2>/dev/null | while read -r f; do cp "$f" "$EVIDENCE_DIR/xml/"; done
for f in "$EVIDENCE_DIR"/xml/*.xml; do [ -f "$f" ] || continue; grep -o '<testsuite [^>]*' "$f" | head -1; grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,200}' "$f"; done
grep -E 'BUILD (SUCCESSFUL|FAILED)|tests completed|e: ' "$EVIDENCE_DIR/gradle.log" | head -20
sed -n '/What went wrong/,/Try:/p' "$EVIDENCE_DIR/gradle.log" | head -20
echo "gradle exit $status"
exit $status