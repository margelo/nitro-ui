#!/bin/sh
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
repository="$SRCROOT/../.."
resources="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
mkdir -p "$resources"
if [ "$CONFIGURATION" = "Release" ]; then
  bun "$repository/packages/bundler/src/build.ts" "$SRCROOT/src/index.tsx" "$resources/main.hbc" --release
else
  bun "$repository/packages/bundler/src/build.ts" "$SRCROOT/src/index.tsx" "$resources/main.js"
fi
