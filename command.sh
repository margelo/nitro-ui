set -uo pipefail
EV="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$EV"
ROOT=$PWD
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests 'com.margelo.nitro.navigation.NavigationStackScreenView*' --console=plain > "$EV/gradle.log" 2>&1
status=$?
cd "$ROOT"
find . -name 'TEST-com.margelo.nitro.navigation.NavigationStackScreenView*.xml' -not -path "./.review-evidence/*" -exec cp {} "$EV/" \;
for f in "$EV"/TEST-*.xml; do [ -f "$f" ] && { grep -o '<testsuite [^>]*' "$f" | head -1; grep -oE '<testcase name="[^"]*"|<failure message="[^"]{0,200}|REVIEW fr label[^<]*' "$f"; }; done
grep -E 'FAILED|BUILD (SUCCESSFUL|FAILED)|tests completed|^e: ' "$EV/gradle.log" | head -40
echo "gradle exit=$status"
exit $status