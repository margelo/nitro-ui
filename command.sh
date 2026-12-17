mkdir -p "$EVIDENCE_DIR"; R=$PWD
cd "$R/packages/nitro-ui-cli" && bun test tests/pr_extended.test.ts > "$EVIDENCE_DIR/cli-new.log" 2>&1; echo cli-new-exit=$?; grep -E '\(pass\)|\(fail\)|PROBE|error:|Expected|Received' "$EVIDENCE_DIR/cli-new.log" | head -60
cd "$R/packages/nitro-ui-widgets" && bun test tests/pr_params.test.tsx > "$EVIDENCE_DIR/widgets-new.log" 2>&1; echo widgets-new-exit=$?; grep -E '\(pass\)|\(fail\)|error:|Expected|Received' "$EVIDENCE_DIR/widgets-new.log" | head -40
cd "$R/packages/nitro-ui-cli" && bun test > "$EVIDENCE_DIR/cli-suite.log" 2>&1; echo cli-suite-exit=$?; tail -5 "$EVIDENCE_DIR/cli-suite.log"
cd "$R/packages/nitro-ui-widgets" && bun test > "$EVIDENCE_DIR/widgets-suite.log" 2>&1; echo widgets-suite-exit=$?; tail -5 "$EVIDENCE_DIR/widgets-suite.log"
cd "$R" && timeout 900 bun run typecheck > "$EVIDENCE_DIR/typecheck.log" 2>&1; echo typecheck-exit=$?; grep -E 'error TS' "$EVIDENCE_DIR/typecheck.log" | head -20