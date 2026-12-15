#!/usr/bin/env bash
set -u
ROOT=$(pwd)
OUT="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$OUT"
WORK=$(mktemp -d)
for NAME in MyApp Data Import Enum Switch Fun When Object Typeof; do
  DEST="$WORK/$NAME"
  ( cd "$WORK" && bun "$ROOT/packages/create-nitro-ui/src/cli.ts" "$NAME" --no-install ) >"$OUT/$NAME.log" 2>&1
  CODE=$?
  if [ -d "$DEST" ]; then EXISTS=yes; else EXISTS=no; fi
  PKG=$(grep -rhs '^package ' "$DEST/android" --include='MainActivity.kt' | head -1)
  FIRST=$(head -c 160 "$OUT/$NAME.log" | tr '\n' ' ')
  echo "name=$NAME exit=$CODE dir=$EXISTS pkg='$PKG' out='$FIRST'"
done
