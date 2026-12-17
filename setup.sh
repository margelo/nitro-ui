set -x
bun --version
bun install --ignore-scripts
# Fetch the published linux-x64 hermesc/shermes host compilers (public npm package) instead of building from source
(cd packages/nitro-hermes && bun run build) || echo 'nitro-hermes compiler fetch failed'
# Prepare native/example state the bundler may depend on; tolerate failure on Linux
bun run prepare-native || echo 'prepare-native failed (continuing)'
bun run build || echo 'package build failed (continuing)'
ls -la packages/nitro-hermes/compilers/linux-x64/bin || true
cat packages/nitro-hermes/compilers/linux-x64/bin/version 2>/dev/null || true