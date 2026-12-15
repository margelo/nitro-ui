mkdir -p "$EVIDENCE_DIR"
EV=$(cd "$EVIDENCE_DIR" && pwd)
LOG="$EV/gradle.log"
echo "log: $LOG"
(cd apps/example/android && ./gradlew --console=plain :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.ModalEdgeTest' --tests 'com.margelo.nitro.renderer.AccessibilityTest' -i > "$LOG" 2>&1); status=$?
echo "gradle exit: $status"
find . -path '*test-results*' -name 'TEST-*Modal*.xml' -exec cp {} "$EV/" \; 2>/dev/null
find . -path '*test-results*' -name 'TEST-*Accessibility*.xml' -exec cp {} "$EV/" \; 2>/dev/null
matches=$(grep -E 'MODAL_EDGE|PASSED|FAILED|AssertionError|ComparisonFailure|^e: |BUILD (SUCCESSFUL|FAILED)|tests completed|What went wrong' "$LOG" | head -60)
if [ -n "$matches" ]; then echo "$matches"; else echo '--- no matches; log tail ---'; tail -40 "$LOG"; fi
if [ $status -ne 0 ]; then echo '--- error context ---'; grep -A6 -E 'What went wrong|AssertionError' "$LOG" | head -40; fi
exit $status