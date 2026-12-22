set -e
bun install --frozen-lockfile --ignore-scripts
git submodule update --init --depth 1 packages/nitro-hermes/hermes
if ! command -v cmake >/dev/null || ! command -v ninja >/dev/null || ! command -v clang >/dev/null || ! command -v patch >/dev/null; then sudo apt-get update -y && sudo apt-get install -y cmake ninja-build clang patch; fi
CC=clang CXX=clang++ cmake -S packages/nitro-hermes/hermes -B .hermes-host -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_ENABLE_INTL=OFF -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF
cmake --build .hermes-host --target shermes shermes_console hermesvm
ls -la .hermes-host/bin/shermes