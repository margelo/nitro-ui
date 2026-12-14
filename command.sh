set +e +o pipefail
E="${EVIDENCE_DIR:-$PWD/.review-evidence}"; mkdir -p "$E"; root=$PWD
rc=1
for attempt in 1 2 3 4; do
  (cd apps/example/android && ./gradlew --no-daemon :runtime:testDebugUnitTest --tests '*TabIconStateProbeTest' --tests '*NavigationTabsTest' > "$E/gradle-$attempt.log" 2>&1); rc=$?
  cp "$E/gradle-$attempt.log" "$E/gradle.log"
  echo "attempt $attempt gradle exit $rc"
  [ "$rc" -eq 0 ] && break
  if grep -qE '429|Too Many Requests|Could not resolve all|Could not GET|Read timed out|Connection reset' "$E/gradle.log" && ! grep -qE '^e: |There were failing tests|tests completed, [0-9]+ failed' "$E/gradle.log"; then
    echo "network/resolve failure, retrying after pause"; sleep $((attempt * 90))
  else
    break
  fi
done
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