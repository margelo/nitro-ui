#!/bin/sh
# Bundles the app's JavaScript into its resources. Debug builds load source;
# other configurations load Hermes bytecode.
set -eu
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

build="$SRCROOT/../../packages/bundler/src/build.ts"
entry="$SRCROOT/src/index.tsx"
resources="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"

if [ "$CONFIGURATION" = "Debug" ]; then
  bun "$build" "$entry" "$resources/main.js"
else
  bun "$build" "$entry" "$resources/main.hbc" --release
fi
