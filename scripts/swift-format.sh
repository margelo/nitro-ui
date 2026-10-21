#!/bin/bash

set -e

SWIFT_DIRS=(
  "packages/react-nitro-core/Sources"
  "packages/react-nitro-networking/Sources"
  "packages/react-nitro-renderer/Sources"
  "packages/react-nitro-runtime/Sources"
)

if which swift >/dev/null; then
  DIRS=$(printf "%s " "${SWIFT_DIRS[@]}")
  find $DIRS -type f \( -name "*.swift" \) -print0 | while read -d $'\0' file; do
    swift format --in-place "$file"
  done
  echo "Swift Format done!"
else
  echo "error: swift not installed, install the toolchain with Xcode."
  exit 1
fi
