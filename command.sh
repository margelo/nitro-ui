set -o pipefail
mkdir -p "$EVIDENCE_DIR"
cd packages/nitro-ui-cli
bun test tests/fingerprintPlatformProbe.test.ts --reporter=junit --reporter-outfile="$EVIDENCE_DIR/probe-junit.xml" > "$EVIDENCE_DIR/probe.log" 2>&1; probe=$?
grep -E '^\[probe\]|\(pass\)|\(fail\)|error:|Expected|Received| pass$| fail$|Ran ' "$EVIDENCE_DIR/probe.log" | cut -c1-400 | head -80
echo "probe exit=$probe"
bun test tests/fingerprint.test.ts > "$EVIDENCE_DIR/fingerprint.log" 2>&1; existing=$?
grep -E '\(pass\)|\(fail\)| pass$| fail$|Ran ' "$EVIDENCE_DIR/fingerprint.log" | head -20
echo "existing exit=$existing"
exit $probe