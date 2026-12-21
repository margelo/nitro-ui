#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
root="$(git rev-parse --show-toplevel)"
hermes="$root/packages/nitro-hermes/hermes"
build="$PWD/.build"
vm="$build/hermes"
cmake -S "$hermes" -B "$vm" -G Ninja \
  -DHERMES_APPLE_TARGET_PLATFORM=macosx -DCMAKE_OSX_DEPLOYMENT_TARGET=13.0 \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_FLAGS_RELEASE="-O1 -DNDEBUG" \
  -DHERMES_ENABLE_INTL=ON -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF \
  -DHERMES_ALLOW_BOOST_CONTEXT=0 -DHERMES_RELEASE_VERSION=260318099.0.0
cmake --build "$vm" --parallel 8 --target hermesvm_a
c++ -std=c++17 -DNDEBUG -DHERMESVM_LOG_HEAP_SEGMENT_SIZE=22 -DHERMES_ENABLE_INTL \
  -I"$hermes/API" -I"$hermes/API/jsi" -I"$hermes/public" -I"$hermes/include" -I"$vm/include" \
  evaluate.cpp "$vm/lib/libhermesvm_a.a" "$vm/jsi/libjsi.a" -framework Foundation -framework CoreFoundation -o "$build/evaluate"

runtime="$root/packages/nitro-ui-runtime/Sources"
storage="$runtime/NitroBundleStorage"
dev="$root/packages/nitro-ui-dev/Sources/NitroUIDev"
echo "module NitroBundleStorage { umbrella \"$storage/include/NitroBundleStorage\" export * }" > "$build/module.modulemap"
for source in BundleStorage DirectoryStore; do
  clang++ -std=c++20 -I"$storage/include" -c "$storage/$source.cpp" -o "$build/$source.o"
done

# Compile the loader and store together, pointing the cache at the probe's temporary directory.
for name in DevBundleLoad DevBundleLoader DevServerBuildError; do
  sed -e '/^import NitroUIRuntime$/d' -e 's/let caches = .*/let caches = Probe.cache/' \
    "$dev/$name.swift" > "$build/$name.swift"
done
grep -q 'let caches = Probe.cache' "$build/DevBundleLoader.swift"
swiftc -swift-version 6 -I "$build" "$runtime/NitroUIRuntime/BundleStore.swift" "$build"/Dev*.swift Probe.swift \
  "$build/BundleStorage.o" "$build/DirectoryStore.o" -lc++ -o "$build/probe"

bun -e 'import { bundle } from "../src/bundle"; await bundle("./runtime.js", ".build/runtime.js", { reactCompiler: false })'
python3 reproduce.py
