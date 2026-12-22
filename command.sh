mkdir -p "$EVIDENCE_DIR"
cd apps/example/android
./gradlew :runtime:testDebugUnitTest --tests '*TextInputTheme*' > "$EVIDENCE_DIR/gradle.log" 2>&1; status=$?
echo "gradle exit=$status"
for f in $(find / -path '*test-results/testDebugUnitTest/TEST-*TextInputTheme*.xml' 2>/dev/null); do
  echo "== $f"
  grep -E '<testsuite|<testcase|<failure' "$f" | sed 's/^ *//' | cut -c1-300
  grep -o 'REVIEW[^<]*' "$f"
done
tail -n 25 "$EVIDENCE_DIR/gradle.log"