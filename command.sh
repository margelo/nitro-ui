E="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$E"; root=$PWD
(cd apps/example/android && ./gradlew --no-daemon :runtime:testDebugUnitTest --tests '*NavigationTabsTest' --tests '*TabIconStateProbeTest' > "$E/gradle.log" 2>&1); rc=$?
find "$root" -path '*/node_modules' -prune -o -path '*/test-results/testDebugUnitTest/TEST-*Tab*.xml' -print | while read -r f; do cp "$f" "$E/"; echo "== $(basename "$f")"; grep -oE '<testsuite [^>]*tests="[0-9]+"[^>]*failures="[0-9]+"[^>]*errors="[0-9]+"|<testcase name="[^"]*"|<failure message="[^"]{0,300}|PROBE [^<]*' "$f"; done
if [ $rc -ne 0 ]; then echo "gradle exit $rc"; grep -E 'error:|e: |FAILED|BUILD' "$E/gradle.log" | head -n 30; fi
exit $rc