set -e
bun install --frozen-lockfile --ignore-scripts > "$EVIDENCE_DIR/install.log" 2>&1 || bun install --ignore-scripts > "$EVIDENCE_DIR/install2.log" 2>&1
git submodule update --init --depth 1 packages/nitro-hermes/hermes > "$EVIDENCE_DIR/submodule.log" 2>&1 || echo 'submodule init failed'
bun run prepare-native > "$EVIDENCE_DIR/prepare-native.log" 2>&1 || echo "prepare-native exited $?"
mkdir -p packages/nitro-ui-cli/native/nitro-core
[ -f packages/nitro-ui-cli/native/nitro-core/Package.swift ] || cp packages/nitro-core/Package.swift packages/nitro-ui-cli/native/nitro-core/Package.swift
ls -la packages/nitro-ui-cli/native/nitro-core packages/nitro-core | tee "$EVIDENCE_DIR/native-layout.txt"