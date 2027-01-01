set -e
git submodule update --init --depth 1 --jobs 4
test -f packages/nitro-ui-layout-starlight/lynx/core/renderer/starlight/layout/layout_object.h
bun install --frozen-lockfile > "$EVIDENCE_DIR/install.log" 2>&1 || { tail -30 "$EVIDENCE_DIR/install.log"; exit 1; }
tail -5 "$EVIDENCE_DIR/install.log"