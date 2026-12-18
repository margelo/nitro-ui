#!/bin/sh
# Build what bench.mjs needs from the pinned Hermes, with the VM settings of packages/nitro-ui-runtime
# (no JIT, 64-bit heap values).
#
#   ./build-hermes.sh <build directory>              compilers and VM for this Mac        -> HERMES_BUILD
#   ./build-hermes.sh --patched <build directory>    VM with hermes-patches/ applied      -> HERMES_PATCHED_BUILD
#   ./build-hermes.sh --android <build directory>    VM for Android arm64                 -> HERMES_ANDROID_BUILD
#   ./build-hermes.sh --android --patched <build directory>                               -> HERMES_ANDROID_PATCHED_BUILD
#
# --patched copies the Hermes source to <build directory>/source and applies the patches there, so the
# submodule stays clean. --android needs ANDROID_NDK_HOME, and HERMES_BUILD for the host compilers.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
source_directory="$(cd "$here/../../packages/nitro-hermes/hermes" && pwd)"
android=0
patched=0
while [ $# -gt 1 ]; do
  case "$1" in
    --android) android=1 ;;
    --patched) patched=1 ;;
    *) echo "Unknown option $1" >&2; exit 1 ;;
  esac
  shift
done
build_directory="$1"

if [ $patched = 1 ]; then
  if [ ! -d "$build_directory/source" ]; then
    mkdir -p "$build_directory"
    git -C "$source_directory" worktree add --detach "$build_directory/source" HEAD
    for patch in "$here"/hermes-patches/*.patch; do
      git -C "$build_directory/source" apply "$patch"
    done
  fi
  source_directory="$build_directory/source"
fi

set -- -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ALLOW_BOOST_CONTEXT=0 -DHERMES_ENABLE_DEBUGGER=OFF \
  -DHERMESVM_ALLOW_JIT=0 -DHERMESVM_INTERNAL_JAVASCRIPT_NATIVE=ON -DHERMES_SLOW_DEBUG=OFF -DHERMES_ENABLE_INTL=OFF
if [ $android = 1 ]; then
  # A command line binary has no JVM, so it cannot use the Java Unicode backend or fbjni.
  cmake -S "$source_directory" -B "$build_directory" "$@" \
    -DCMAKE_TOOLCHAIN_FILE="$ANDROID_NDK_HOME/build/cmake/android.toolchain.cmake" \
    -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 -DANDROID_STL=c++_static \
    -DCMAKE_CXX_FLAGS=-DHERMES_PLATFORM_UNICODE=6 -DHERMES_ENABLE_NAPI=OFF -DHERMES_ENABLE_TOOLS=OFF \
    -DHERMES_IS_MOBILE_BUILD=ON -DIMPORT_HOST_COMPILERS="$HERMES_BUILD/ImportHostCompilers.cmake"
  ninja -C "$build_directory" hermesvm_a
elif [ $patched = 1 ]; then
  cmake -S "$source_directory" -B "$build_directory" "$@" -DHERMES_APPLE_TARGET_PLATFORM=macosx
  ninja -C "$build_directory" hermesvm_a
else
  cmake -S "$source_directory" -B "$build_directory" "$@" -DHERMES_APPLE_TARGET_PLATFORM=macosx
  ninja -C "$build_directory" hermesc shermes hermesvm_a
fi
