set +e
mkdir -p "$EVIDENCE_DIR"
REPO=$(pwd)
FILTER="--tests com.margelo.nitro.renderer.LayoutPassCrossCheckTest"
if [ -f packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/renderer/ViewStateLayoutPassTest.kt ]; then FILTER="$FILTER --tests com.margelo.nitro.renderer.ViewStateLayoutPassTest"; fi
echo "filter: $FILTER"
rc=0
(cd apps/example/android && ./gradlew :runtime:testDebugUnitTest $FILTER --continue > "$EVIDENCE_DIR/gradle-filtered.log" 2>&1) || rc=$?
echo "gradle exit=$rc"
find "$REPO" -path '*test-results*' -name 'TEST-com.margelo.nitro.renderer.*.xml' 2>/dev/null | while read -r f; do cp "$f" "$EVIDENCE_DIR/"; done || true
if ls "$EVIDENCE_DIR"/TEST-*.xml >/dev/null 2>&1; then bash summarize-tests.sh "$EVIDENCE_DIR"/TEST-*.xml || true; else echo 'no test XML found'; grep -E '^e: |error:|FAILURE|What went wrong' -A3 "$EVIDENCE_DIR/gradle-filtered.log" | head -n 30 || true; fi
grep -E 'BUILD (SUCCESSFUL|FAILED)|tests completed' "$EVIDENCE_DIR/gradle-filtered.log" | tail -n 3 || true
exit $rc