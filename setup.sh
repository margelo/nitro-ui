set -e
mkdir -p "$EVIDENCE_DIR"
git submodule update --init --recursive --depth 1 > "$EVIDENCE_DIR/submodules.log" 2>&1 || { tail -40 "$EVIDENCE_DIR/submodules.log"; exit 1; }
bun install --frozen-lockfile > "$EVIDENCE_DIR/install.log" 2>&1 || bun install > "$EVIDENCE_DIR/install.log" 2>&1 || { tail -40 "$EVIDENCE_DIR/install.log"; exit 1; }
cd apps/example
if [ "$(uname -m)" = arm64 ]; then xc="$EVIDENCE_DIR/simulator.xcconfig"; echo 'ARCHS = arm64' > "$xc"; export XCODE_XCCONFIG_FILE="$xc"; fi
bun run nitro-ui ios --build-only > "$EVIDENCE_DIR/build.log" 2>&1 || { grep -E 'error:|fatal error' "$EVIDENCE_DIR/build.log" | head -30; tail -30 "$EVIDENCE_DIR/build.log"; exit 1; }
echo BUILD_OK