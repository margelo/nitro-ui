mkdir -p "$EVIDENCE_DIR"
cd packages/nitro-networking
bun test --preload ./test/preload.ts ./test/request-fetch.test.ts 2>&1 | tee "$EVIDENCE_DIR/bun-test.log"
exit ${PIPESTATUS[0]}