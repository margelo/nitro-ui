set +e +o pipefail
E="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$E"; root=$PWD
rc=0
(cd apps/example/android && ./gradlew --no-daemon :runtime:testDebugUnitTest --tests '*NavigationTabsTest' --tests '*TabIconStateProbeTest' > "$E/gradle.log" 2>&1) || rc=$?
echo "gradle exit $rc"
for f in $(find "$root" -path '*/node_modules' -prune -o -path '*/test-results/testDebugUnitTest/TEST-*Tab*.xml' -print 2>/dev/null); do
  cp "$f" "$E/" || true
  echo "== $(basename "$f")"
  grep -oE '<testsuite [^>]*|<testcase name="[^"]*"|<failure message="[^"]{0,400}|PROBE [^<]*' "$f" | sed -E 's/(hostname|timestamp)="[^"]*"//g' | head -n 40 || true
done
if [ "$rc" -ne 0 ]; then
  grep -E '^e: |error:|FAILED|BUILD (FAILED|SUCCESSFUL)|What went wrong' -A2 "$E/gradle.log" | head -n 40 || true
  tail -n 15 "$E/gradle.log" || true
fi
exit $rc