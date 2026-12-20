set +e +o pipefail
EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$EV"; ROOT="$PWD"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.StackModalEdgeTest' --console=plain > "$EV/gradle.log" 2>&1
status=$?
cd "$ROOT"
echo "gradle exit: $status"
find . -name 'TEST-com.margelo.nitro.navigation.StackModalEdgeTest.xml' -not -path '*/.review-evidence/*' -exec cp {} "$EV/" \; 2>/dev/null
X="$EV/TEST-com.margelo.nitro.navigation.StackModalEdgeTest.xml"
if [ -f "$X" ]; then
  grep -o '<testsuite [^>]*>' "$X" | head -c 400; echo
  grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$X"
else
  echo 'No test XML. Compile errors / tail:'
  grep -E '^e: |error:|FAILURE|What went wrong' "$EV/gradle.log" | head -n 30
  tail -n 40 "$EV/gradle.log"
fi
exit $status