set -uo pipefail
EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$EV"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --continue > "$EV/gradle.log" 2>&1
status=$?
cd ../../..
echo "gradle exit=$status"
mkdir -p "$EV/xml"
find . -path '*test-results/testDebugUnitTest*' -name 'TEST-*.xml' -not -path './node_modules/*' -exec cp {} "$EV/xml/" \; 2>/dev/null
python3 -I .review/summarize.py "$EV/xml"
if [ "$status" != 0 ]; then grep -E 'FAILED|error:|e: |What went wrong' -A3 "$EV/gradle.log" | head -40; fi
exit $status