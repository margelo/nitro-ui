set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
bun install --frozen-lockfile --ignore-scripts
if ! command -v cmake >/dev/null || ! command -v ninja >/dev/null || ! command -v clang >/dev/null; then sudo apt-get update -qq && sudo apt-get install -y -qq cmake ninja-build clang; fi
export CC=clang CXX=clang++
cmake -S packages/nitro-hermes/hermes -B /tmp/hermes-host -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_ENABLE_INTL=OFF -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF > /tmp/hermes-config.log 2>&1
cmake --build /tmp/hermes-host --target shermes shermes_console hermesvm > /tmp/hermes-build.log 2>&1
ls -la /tmp/hermes-host/bin/shermes