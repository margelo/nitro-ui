#!/usr/bin/env bash
set -euo pipefail

# Install the example's unminified Release APK on a clean API 36 emulator first.
app=com.margelo.nitroui.example
output=packages/nitro-ui-runtime/android/src/main/baseline-prof.txt
temporary=$(mktemp -d)
trap 'rm -rf "$temporary"' EXIT

for launch in 1 2 3 4 5; do
  adb shell am start -S -W -n "$app/.MainActivity"
  sleep 2
  adb shell cmd package dump-profiles --dump-classes-and-methods "$app"
  adb exec-out cat "/data/misc/profman/$app-primary.prof.txt" > "$temporary/$launch.txt"
done

# ART can report even startup calls as post-startup (P). Mark the methods
# exercised by these launches for compilation (H) and startup (S) too.
# Skip D8 names that can change when the consuming app builds the library.
export LC_ALL=C
awk -F '->' '
  /^[HSP]*Lcom\/margelo\/(nitroui\/runtime|nitro\/(core|utils|renderer|navigation|networking))\// && !/\$\$ExternalSynthetic|\$r8\$/ {
    sub(/^[HSP]+/, "")
    print $1
    if (NF == 2) print "HSP" $0
  }
' "$temporary"/*.txt | sort -u > "$temporary/profile"

if ! grep -q '^HSPLcom/margelo/nitro/renderer/HybridLabel;->afterUpdate()V$' "$temporary/profile"; then
  echo "Missing label rendering calls. Check that the unminified example opened." >&2
  exit 1
fi
cp "$temporary/profile" "$output"
