#!/usr/bin/env bash
LOG="$(cd "$(dirname "$0")" && pwd)/bun-invocations.log"
echo "$*" >> "$LOG"
out=""; prev=""
for a in "$@"; do
  if [ "$prev" = "--output" ]; then out="$a"; fi
  prev="$a"
done
if [ -n "$out" ]; then
  mkdir -p "$(dirname "$out")"
  echo "// fake bundle $(date +%s%N)" > "$out"
fi
exit 0
