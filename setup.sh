set -euxo pipefail
git submodule update --init --depth 1 packages/nitro-hermes/hermes
if ! command -v cmake >/dev/null || ! command -v ninja >/dev/null; then (sudo apt-get update && sudo apt-get install -y cmake ninja-build) || python3 -m pip install --user cmake ninja; export PATH="$HOME/.local/bin:$PATH"; fi
if command -v clang >/dev/null; then export CC=clang CXX=clang++; fi
cmake -S packages/nitro-hermes/hermes -B /tmp/hermes-host -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_ENABLE_INTL=OFF -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF
cmake --build /tmp/hermes-host --target shermes shermes_console hermesvm
bun install --frozen-lockfile --ignore-scripts
python3 -I bench-tools/make_base.py "$PWD" /tmp/nitro-base
diff -u /tmp/nitro-base/packages/nitro-networking/src/Headers.ts packages/nitro-networking/src/Headers.ts || true
if git cat-file -e ca6a44ba:packages/nitro-networking/src/Headers.ts 2>/dev/null; then git show ca6a44ba:packages/nitro-networking/src/Headers.ts | diff -q - /tmp/nitro-base/packages/nitro-networking/src/Headers.ts && echo 'reconstructed base matches ca6a44ba' || echo 'NOTE: reconstructed base differs from ca6a44ba'; fi