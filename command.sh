cd packages/nitro-ui-renderer
npx_tsc() { bun run typecheck; }
bun run typecheck > "$EVIDENCE_DIR/typecheck.log" 2>&1; echo typecheck_exit=$?; grep -E 'error TS' "$EVIDENCE_DIR/typecheck.log" | head -30
bun test --isolate ./test/zz-prop-setters-runtime.test.ts > "$EVIDENCE_DIR/runtime.log" 2>&1; echo runtime_exit=$?; tail -25 "$EVIDENCE_DIR/runtime.log"
rm test/zz-prop-setters-runtime.test.ts
bun run test > "$EVIDENCE_DIR/suite.log" 2>&1; echo suite_exit=$?; tail -8 "$EVIDENCE_DIR/suite.log"