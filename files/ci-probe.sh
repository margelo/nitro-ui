#!/usr/bin/env bash
set -u
export PATH="$HOME/.bun/bin:$PATH"
E="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$E"
ROOT=$(pwd)
bun install --frozen-lockfile --ignore-scripts >"$E/install.log" 2>&1 || { echo install failed; tail -20 "$E/install.log"; exit 2; }
echo '== registry probe'
bun probe-hermes.ts 2>&1 | tee "$E/probe.log" | tail -15
echo '== hermes build'
bun run --filter nitro-hermes build >"$E/hermes-build.log" 2>&1; echo "hermes-build exit=$?"; grep -m1 -E 'error:' "$E/hermes-build.log"
for i in 1 2 3; do
  (cd "$ROOT/packages/nitro-ffigen" && bun run test) >"$E/ffigen-$i.log" 2>&1; rc=$?
  echo "ffigen run $i exit=$rc $(grep -E '^ *[0-9]+ (pass|fail)' "$E/ffigen-$i.log" | tr '\n' ' ')"
  [ $rc -ne 0 ] && grep -m3 -E '\(fail\)|error:|timed out' "$E/ffigen-$i.log"
done
exit 0
