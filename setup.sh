set -e
bun install --frozen-lockfile --ignore-scripts > "$EVIDENCE_DIR/install.log" 2>&1 || bun install --ignore-scripts > "$EVIDENCE_DIR/install2.log" 2>&1
git submodule update --init --depth 1 packages/nitro-hermes/hermes > "$EVIDENCE_DIR/submodule.log" 2>&1 || echo 'submodule init failed'