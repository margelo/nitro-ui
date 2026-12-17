#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
source_dir=../../Sources/NitroBundleStorage
binary=$(mktemp)
trap 'rm -f "$binary"' EXIT
"${CXX:-clang++}" -std=c++20 -Wall -Wextra -Werror -pthread -I"$source_dir/include" \
  "$source_dir/BundleStorage.cpp" BundleStorageTests.cpp -o "$binary"
"$binary"
