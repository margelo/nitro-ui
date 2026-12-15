set -e
python3 scripts/performance/prepare.py . candidate
bun install --ignore-scripts > "$EVIDENCE_DIR/install.log" 2>&1 || { tail -40 "$EVIDENCE_DIR/install.log"; exit 1; }
bun run prepare-native > "$EVIDENCE_DIR/prepare-native.log" 2>&1 || { tail -40 "$EVIDENCE_DIR/prepare-native.log"; exit 1; }