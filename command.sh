set -o pipefail
mkdir -p "$EVIDENCE_DIR"
cp /tmp/install.log /tmp/prepare.log "$EVIDENCE_DIR"/ 2>/dev/null || true
cd packages/nitro-ui-cli && bun test --timeout 300000 test/fingerprintSvgConsistency.test.ts 2>&1 | tee "$EVIDENCE_DIR/svg-consistency.log" | tail -50