#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 3 || ! $2 =~ ^(baseline|candidate)$ || $3 != *.app ]]; then
  echo "Usage: $0 <expendable-checkout> <baseline|candidate> <output.app>" >&2
  exit 2
fi
checkout=$(cd "$1" && pwd)
output=$3
if [[ -e "$output" ]]; then
  echo "Output already exists: $output" >&2
  exit 2
fi
python3 "$(dirname "$0")/stage.py" "$checkout"
(cd "$checkout/apps/example" && xcodebuild \
  -project 'NitroUI Example.xcodeproj' -scheme 'NitroUI Example' \
  -configuration Release -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath .nitro/build -jobs 3 \
  ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO \
  PRODUCT_BUNDLE_IDENTIFIER="com.margelo.nitroui.performance.header.$2" build)
mkdir -p "$(dirname "$output")"
ditto "$checkout/apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app" "$output"
