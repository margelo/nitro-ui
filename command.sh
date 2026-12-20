set +e +o pipefail
cd packages/nitro-ui-renderer
bun run typecheck > "$EVIDENCE_DIR/typecheck.log" 2>&1; tc=$?; echo typecheck_exit=$tc
(grep -E 'error TS' "$EVIDENCE_DIR/typecheck.log" | head -20) || true
bun test ./test/zz-prop-setters-runtime.test.ts > "$EVIDENCE_DIR/runtime.log" 2>&1; rt=$?; echo runtime_exit=$rt
tail -40 "$EVIDENCE_DIR/runtime.log" || true
rm -f test/zz-prop-setters-runtime.test.ts
bun run test > "$EVIDENCE_DIR/suite.log" 2>&1; su=$?; echo suite_exit=$su
tail -8 "$EVIDENCE_DIR/suite.log" || true
if [ $tc -ne 0 ] || [ $rt -ne 0 ] || [ $su -ne 0 ]; then exit 1; fi
exit 0