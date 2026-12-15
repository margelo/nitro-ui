set +e
mkdir -p "$EVIDENCE_DIR"
EV=$(cd "$EVIDENCE_DIR" && pwd)
LOG="$EV/gradle.log"
status=0
(cd apps/example/android && ./gradlew --console=plain :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ModalEdgeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' -i > "$LOG" 2>&1) || status=$?
echo "gradle exit: $status"
find . -path '*test-results*' -name 'TEST-*Modal*.xml' -exec cp {} "$EV/" \; 2>/dev/null
find . -path '*test-results*' -name 'TEST-*AccessibilityTest*.xml' -exec cp {} "$EV/" \; 2>/dev/null
find /home/runner -path '*test-results*' -name 'TEST-*Modal*.xml' -exec cp {} "$EV/" \; 2>/dev/null
find /home/runner -path '*test-results*' -name 'TEST-*AccessibilityTest*.xml' -exec cp {} "$EV/" \; 2>/dev/null
echo '--- test results ---'
for f in "$EV"/TEST-*.xml; do [ -f "$f" ] || continue; grep -o '<testsuite [^>]*' "$f" | sed -E 's/.*name="([^"]*)".*tests="([0-9]+)".*failures="([0-9]+)".*errors="([0-9]+)".*/\1 tests=\2 failures=\3 errors=\4/'; grep -o '<testcase name="[^"]*"' "$f" | sed 's/<testcase //'; grep -oE '<failure message="[^"]{0,300}' "$f"; done
echo '--- markers ---'
grep -E 'MODAL_EDGE|PASSED$|FAILED$|AssertionError|^e: |BUILD (SUCCESSFUL|FAILED)|tests completed' "$LOG" | head -50
if [ $status -ne 0 ]; then echo '--- error context ---'; grep -A8 -E 'What went wrong' "$LOG" | head -30; grep -E '^e: ' "$LOG" | head -10; fi
exit $status