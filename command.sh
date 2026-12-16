set +e +o pipefail
repo="$PWD"; E="${EVIDENCE_DIR:-/tmp/evidence}"; case "$E" in /*) ;; *) E="$repo/$E";; esac; mkdir -p "$E"
cd "$repo/apps/example/android" || exit 2
./gradlew --no-daemon :runtime:testDebugUnitTest --tests 'com.margelo.nitro.renderer.TextInputFocusTest' > "$E/gradle.log" 2>&1
code=$?
cd "$repo"
echo "gradle exit: $code"
find "$repo" -path '*test-results/testDebugUnitTest/*TextInputFocusTest*.xml' -exec cp {} "$E/" \; 2>/dev/null
found=0
for f in "$E"/*.xml; do [ -f "$f" ] || continue; found=1; grep -oE '<testsuite [^>]*>|<testcase name="[^"]*"|<failure message="[^"]{0,300}' "$f"; done
if [ $found = 0 ]; then echo '--- errors ---'; grep -E '^e: |error:|FAILED|What went wrong|Exception' -A4 "$E/gradle.log" | head -n 80; echo '--- tail ---'; tail -n 40 "$E/gradle.log"; fi
exit $code