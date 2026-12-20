#!/usr/bin/env bash
set -u
BUNDLER=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$EVIDENCE_DIR"
APP=$(mktemp -d "$BUNDLER/tests/broken-sh-XXXXXX")
mkdir -p "$APP/src"
echo 'globalThis.probeValue = 1' > "$APP/src/index.ts"
printf "export default function brokenPlugin() { throw new Error('This plugin is broken.') }\n" > "$APP/broken-plugin.ts"
PORT=48123
URL=http://localhost:$PORT
cd "$APP"
NITRO_DEV_SERVER_URL=$URL bun "$BUNDLER/src/dev.ts" "$APP/src/index.ts" \
  --ios-project "$APP/ios/App.xcodeproj" --ios-scheme App --react-compiler false \
  --root "$APP" --plugins '["./broken-plugin.ts"]' \
  < /dev/null > "$EVIDENCE_DIR/server.out" 2> "$EVIDENCE_DIR/server.err" &
PID=$!
started=no
for i in $(seq 1 400); do
  if grep -q "NitroUI waiting on $URL" "$EVIDENCE_DIR/server.out" 2>/dev/null; then started=yes; break; fi
  if ! kill -0 $PID 2>/dev/null; then break; fi
  sleep 0.05
done
echo "RESULT started=$started"
if [ "$started" != yes ]; then
  wait $PID; echo "RESULT server exit before start=$?"
  tail -c 1500 "$EVIDENCE_DIR/server.err" | LC_ALL=C tr -cd '\11\12\40-\176'
  rm -rf "$APP"; exit 2
fi
M=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL/manifest?platform=ios")
echo "RESULT manifest=$M"
sleep 1.5
if kill -0 $PID 2>/dev/null; then ALIVE=yes; else ALIVE=no; fi
echo "RESULT alive_after_manifest=$ALIVE"
C=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL/client.js")
A=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL/app.js?platform=ios")
M2=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL/manifest?platform=android")
echo "RESULT client.js=$C app.js=$A manifest_android=$M2"
if kill -0 $PID 2>/dev/null; then ALIVE2=yes; kill -TERM $PID; wait $PID; else ALIVE2=no; wait $PID; echo "RESULT server exit code=$?"; fi
echo "RESULT alive_at_end=$ALIVE2"
echo "RESULT plugin_error_logged=$(grep -c 'This plugin is broken' "$EVIDENCE_DIR/server.err")"
echo '--- server stderr tail (ascii) ---'
tail -c 800 "$EVIDENCE_DIR/server.err" | LC_ALL=C tr -cd '\11\12\40-\176'
echo
cd "$BUNDLER"; rm -rf "$APP"
if [ "$M" = 200 ] && [ "$ALIVE" = yes ] && [ "$C" = 200 ] && [ "$A" = 500 ] && [ "$ALIVE2" = yes ]; then echo 'RESULT PASS'; exit 0; fi
echo 'RESULT FAIL'; exit 1
