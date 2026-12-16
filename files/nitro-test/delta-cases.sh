#!/usr/bin/env bash
set -u
hc=$1; vm=$2; out=$3
mkdir -p "$out"
fail=0
step() {
  local name=$1; shift
  "$@" >"$out/$name.log" 2>&1
  local rc=$?
  echo "STEP $name rc=$rc"
  if [ $rc -ne 0 ]; then tail -4 "$out/$name.log" | sed 's/^/    /'; fi
  return $rc
}
runvm() {
  local name=$1 file=$2 expected=$3
  if [ ! -x "$vm" ]; then echo "VM missing, skip $name"; return; fi
  local got
  got=$("$vm" "$file" 2>&1); local rc=$?
  echo "$got" > "$out/$name.run.log"
  if [ $rc -eq 0 ] && [ "$got" = "$expected" ]; then echo "RUN $name OK: $got"; else echo "RUN $name MISMATCH rc=$rc got: $got | expected: $expected"; fail=1; fi
}

# Case 1: reported scenario
cat > "$out/base1.js" <<'JS'
globalThis.custom = {__proto__: null, x: 1, y: 2};
globalThis.plain = {x: 3, y: 4};
JS
cp "$out/base1.js" "$out/update1.js"
cat >> "$out/update1.js" <<'JS'
globalThis.added = {other: 456, more: 789};
print(JSON.stringify(Object.keys(added)), JSON.stringify(added), Object.getPrototypeOf(custom) === null, Object.getPrototypeOf(plain) === Object.prototype, JSON.stringify(plain), JSON.stringify(Object.keys(custom)));
JS
exp1='["other","more"] {"other":456,"more":789} true true {"x":3,"y":4} ["x","y"]'
step c1_base "$hc" -O -emit-binary -out "$out/base1.hbc" "$out/base1.js" || fail=1
step c1_same "$hc" -O -emit-binary -base-bytecode "$out/base1.hbc" -out "$out/same1.hbc" "$out/base1.js" || fail=1
step c1_update_nobase "$hc" -O -emit-binary -out "$out/update1_nobase.hbc" "$out/update1.js" || fail=1
runvm c1_nobase "$out/update1_nobase.hbc" "$exp1"
if step c1_update "$hc" -O -emit-binary -base-bytecode "$out/base1.hbc" -out "$out/update1.hbc" "$out/update1.js"; then
  "$hc" -dump-bytecode "$out/update1.hbc" > "$out/update1.txt" 2>&1
  echo "case1 String lines: $(grep -c '^\[String ' "$out/update1.txt")"
  runvm c1_delta "$out/update1.hbc" "$exp1"
else fail=1; fi

# Case 2: several shared key lists, new keys with null proto, reuse of existing lists
cat > "$out/base2.js" <<'JS'
globalThis.a = {__proto__: null, p: 1, q: 2};
globalThis.b = {p: 3, q: 4};
globalThis.c = {__proto__: null, r: 1, rr: 0};
globalThis.d = {r: 2, rr: 0};
globalThis.e = {s: 1, t: 2};
JS
cp "$out/base2.js" "$out/update2.js"
cat >> "$out/update2.js" <<'JS'
globalThis.f = {u: 1, v: 2};
globalThis.g = {__proto__: null, w: 1, ww: 2};
globalThis.h = {p: 9, q: 8};
globalThis.i = {r: 7, rr: 6};
globalThis.j = {s: 5, t: 6};
globalThis.k = {__proto__: null, s: 3, t: 4};
print(JSON.stringify([a,b,c,d,e,f,g,h,i,j,k].map(o => Object.keys(o).join(','))), Object.getPrototypeOf(g) === null, Object.getPrototypeOf(h) === Object.prototype, Object.getPrototypeOf(k) === null, JSON.stringify(f), JSON.stringify(g));
JS
exp2='["p,q","p,q","r,rr","r,rr","s,t","u,v","w,ww","p,q","r,rr","s,t","s,t"] true true true {"u":1,"v":2} {"w":1,"ww":2}'
step c2_base "$hc" -O -emit-binary -out "$out/base2.hbc" "$out/base2.js" || fail=1
step c2_same "$hc" -O -emit-binary -base-bytecode "$out/base2.hbc" -out "$out/same2.hbc" "$out/base2.js" || fail=1
if step c2_update "$hc" -O -emit-binary -base-bytecode "$out/base2.hbc" -out "$out/update2.hbc" "$out/update2.js"; then
  "$hc" -dump-bytecode "$out/update2.hbc" > "$out/update2.txt" 2>&1
  runvm c2_delta "$out/update2.hbc" "$exp2"
else fail=1; fi

echo "OVERALL fail=$fail"
exit $fail
