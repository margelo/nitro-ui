#!/bin/bash
set -u
EVIDENCE_DIR=${EVIDENCE_DIR:-/tmp/evidence}
mkdir -p "$EVIDENCE_DIR"
cd packages/bundler
bun review-probe/probe.ts 2>&1 | tee "$EVIDENCE_DIR/probe.log"
HERMESC=$(grep '^HERMESC' "$EVIDENCE_DIR/probe.log" | cut -d' ' -f2)
for js in "$EVIDENCE_DIR"/*.js; do
  echo "== strings in $(basename ${js%.js}).hbc with path-like content:"
  strings "${js%.js}.hbc" | grep -E 'nitro|/tmp|\.js' | head -5
  "$HERMESC" -dump-bytecode -Xes6-block-scoping -Xasync-generators -w "$js" > "$js.dump" 2>&1
  echo "== dump filename lines:"; grep -iE 'filename|nitro:|\.js' "$js.dump" | head -8
done
HERMES=/tmp/hermes-build/bin/hermes
if [ -x "$HERMES" ]; then
  mapfile -t HBC < "$EVIDENCE_DIR/files.txt"
  # Run both module scripts as one combined run is not supported; concatenate JS as control and run each hbc via a loader.
  cat "$EVIDENCE_DIR"/*.js > /dev/null
  FIRST=${HBC[0]}; SECOND=${HBC[1]}
  echo "== hermes run of second module alone (helper undefined expected) :"
  "$HERMES" "$SECOND" 2>&1 | head -6
  echo "== hermes run of a single-module bytecode that throws inside a function:"
  printf "function helper() {\n  throw new Error('boom single')\n}\nhelper()\n//# sourceURL=nitro:///single.js" > /tmp/single.js
  "$HERMESC" -emit-binary -Xes6-block-scoping -Xasync-generators -w -out /tmp/single.hbc /tmp/single.js
  cp /tmp/single.hbc "$EVIDENCE_DIR/single.hbc"
  "$HERMES" /tmp/single.hbc 2>&1 | head -6
  echo "== control: same source as text:"
  "$HERMES" /tmp/single.js 2>&1 | head -6
else
  echo "HERMES_VM_UNAVAILABLE"; tail -5 /tmp/hermes-build.log 2>/dev/null
fi
