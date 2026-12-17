set -e
command -v clang++ >/dev/null && pkg-config --exists libcrypto zlib || (sudo apt-get update -qq && sudo apt-get install -y -qq clang pkg-config libssl-dev zlib1g-dev)
bun install --frozen-lockfile --ignore-scripts
git submodule update --init --depth 1 packages/nitro-hermes/hermes
bun scripts/hermesCompilers.ts