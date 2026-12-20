#!/usr/bin/env bash
set -u
CLI=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$EVIDENCE_DIR"
APP=$(mktemp -d "$CLI/tests/envprobe-XXXXXX")
mkdir -p "$APP/src"
echo '{"name":"Probe","reactCompiler":false}' > "$APP/app.json"
echo 'globalThis.probeValue = 1' > "$APP/src/index.tsx"
printf 'NITRO_PUBLIC_BAD-KEY=1\n' > "$APP/bad.env"
printf 'NITRO_PUBLIC_GOOD=1\n' > "$APP/good.env"
fail=0
# run_case <name> <envfile> <port>; prints outcome=exited:<code> or outcome=started
run_case() {
  local name=$1 file=$2 port=$3
  local out="$EVIDENCE_DIR/$name.out"
  NITRO_DEV_SERVER_URL=http://localhost:$port bun "$CLI/src/cli.ts" start --root "$APP" --env-file "$file" < /dev/null > "$out" 2>&1 &
  local pid=$!
  local outcome=timeout
  for i in $(seq 1 300); do
    if grep -q 'NitroUI waiting on' "$out" 2>/dev/null; then outcome=started; break; fi
    if ! kill -0 $pid 2>/dev/null; then wait $pid; outcome="exited:$?"; break; fi
    sleep 0.05
  done
  if kill -0 $pid 2>/dev/null; then kill -TERM $pid; wait $pid 2>/dev/null; fi
  echo "RESULT $name outcome=$outcome"
  echo "RESULT $name output: $(head -c 300 "$out" | LC_ALL=C tr -cd '\11\40-\176' )"
  LAST=$outcome
}
run_case missing missing.env 48211
if [ "$LAST" != exited:1 ] || ! grep -q "The env file $APP/missing.env does not exist." "$EVIDENCE_DIR/missing.out"; then echo 'CHECK missing FAIL'; fail=1; else echo 'CHECK missing PASS'; fi
run_case malformed bad.env 48212
if [ "$LAST" != exited:1 ] || ! grep -q 'is not a valid name' "$EVIDENCE_DIR/malformed.out"; then echo 'CHECK malformed FAIL'; fail=1; else echo 'CHECK malformed PASS'; fi
run_case valid good.env 48213
if [ "$LAST" != started ]; then echo 'CHECK valid FAIL'; fail=1; else echo 'CHECK valid PASS'; fi
cd "$CLI"; rm -rf "$APP"
exit $fail
