#!/usr/bin/env bash
set -u
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
root=$(pwd)
summary=()

cd "$root/packages/nitro-ota"
bun test 2>&1 > "$E/ota-bun-test.log"; s=$?; summary+=("nitro-ota bun test exit=$s")
grep -E '^\s*(\(pass\)|\(fail\)|✓|✗)|[0-9]+ (pass|fail)|error:' "$E/ota-bun-test.log" | tail -40

bun run typecheck > "$E/ota-typecheck.log" 2>&1; s=$?; summary+=("nitro-ota typecheck exit=$s")
tail -20 "$E/ota-typecheck.log"

cd "$root"
bash packages/nitro-ui-runtime/tests/storage/run.sh > "$E/storage.log" 2>&1; s=$?; summary+=("BundleStorage tests exit=$s")
tail -10 "$E/storage.log"

# Real Quick Crypto API surface used by catalogCrypto.ts
q=$(find . -path '*node_modules/react-native-quick-crypto/package.json' -not -path '*/node_modules/*/node_modules/*' | head -1)
echo "RNQC: $q"
if [ -n "$q" ]; then
  d=$(dirname "$q")
  grep -rnE 'verifySync|class Ed\b|export .*Buffer|export .*createHash' "$d/src" 2>/dev/null | grep -v test | head -20 | tee "$E/rnqc-api.txt"
fi

printf '%s\n' "${summary[@]}"
for line in "${summary[@]}"; do case "$line" in *exit=0) ;; *) exit 1;; esac; done
