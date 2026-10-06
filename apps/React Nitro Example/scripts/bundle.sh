#!/bin/sh
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
repository="$SRCROOT/../.."
# Only the explicit value 1 enables the native framework.
if [ "${REACT_NITRO_STATIC_FRAMEWORK:-0}" != "1" ]; then unset REACT_NITRO_STATIC_FRAMEWORK; fi
resources="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
mkdir -p "$resources"
if [ "$CONFIGURATION" = "Release" ]; then
  bun "$repository/packages/bundler/src/build.ts" "$SRCROOT/src/index.tsx" "$resources/main.hbc" --release ${REACT_NITRO_STATIC_FRAMEWORK:+--native-framework}
else
  bun "$repository/packages/bundler/src/build.ts" "$SRCROOT/src/index.tsx" "$resources/main.js"
fi
