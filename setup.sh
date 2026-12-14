set -e
bun --version
bun install || (echo 'full install failed, retrying without scripts' && bun install --ignore-scripts && bun run prepare-native || true)
(cd packages/nitro-hermes && bun run build)
ls -la packages/nitro-hermes/compilers/linux-x64/bin/
cat packages/nitro-hermes/compilers/linux-x64/bin/version || true