E="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$E"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --continue > "$E/gradle.log" 2>&1; status=$?
cd ../../..
find . -path ./node_modules -prune -o -path '*/node_modules' -prune -o -name 'TEST-*.xml' -path '*test-results*' -print | while read f; do cp "$f" "$E/"; done
echo "gradle exit=$status"
for f in "$E"/TEST-*.xml; do grep -o '<testsuite name="[^"]*" tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"' "$f"; done
grep -h -o '<testcase name="[^"]*" classname="[^"]*"[^>]*>[[:space:]]*<failure message="[^"]\{0,400\}' "$E"/TEST-*.xml | head -30
grep -h 'PROBE' "$E"/TEST-*.xml | head -20
if ! ls "$E"/TEST-*.xml > /dev/null 2>&1; then tail -60 "$E/gradle.log"; fi
exit $status