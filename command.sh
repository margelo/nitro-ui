mkdir -p "$EVIDENCE_DIR"
EV="$(cd "$EVIDENCE_DIR" && pwd)"
ROOT="$(pwd)"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --continue --console=plain > "$EV/gradle.log" 2>&1; status=$?
cd "$ROOT"
find . -path '*test-results/testDebugUnitTest/*.xml' -exec cp {} "$EV" \; 2>/dev/null
echo "gradle exit: $status"
echo "suites: $(ls "$EV"/TEST-*.xml 2>/dev/null | wc -l)"
for f in "$EV"/TEST-*.xml; do grep -o '<testsuite name="[^"]*" tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"' "$f"; done | grep -E 'ViewBackground|failures="[1-9]|errors="[1-9]'
grep -h -B1 -A4 '<failure\|<error' "$EV"/TEST-*.xml 2>/dev/null | cut -c1-300 | head -40
echo '--- gradle failure ---'
grep -n -A12 'FAILURE:\|What went wrong\|^e: \|FAILED' "$EV/gradle.log" | cut -c1-300 | head -50
tail -8 "$EV/gradle.log"
exit $status