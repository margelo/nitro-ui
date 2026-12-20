EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$EV"; ROOT="$PWD"
cd apps/example/android && ./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.StackModalEdgeTest' --console=plain > "$EV/gradle.log" 2>&1; status=$?
cd "$ROOT"
find . -name 'TEST-com.margelo.nitro.navigation.StackModalEdgeTest.xml' -not -path "*/.review-evidence/*" -exec cp {} "$EV/" \;
echo "gradle exit: $status"
X="$EV/TEST-com.margelo.nitro.navigation.StackModalEdgeTest.xml"
if [ -f "$X" ]; then grep -o '<testsuite [^>]*>' "$X"; grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$X"; else tail -n 40 "$EV/gradle.log"; fi
exit $status