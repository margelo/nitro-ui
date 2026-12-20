#!/usr/bin/env bash
set -u
ROOT=$(pwd)
FIX=$ROOT/fixture
APP=$FIX/app
LOG=$FIX/bun-invocations.log
GRADLEW=$ROOT/packages/nitro-ui-cli/android/project/gradlew
EV=${EVIDENCE_DIR:-/tmp/evidence}
mkdir -p "$EV"
: > "$LOG"
: > "$EV/results.txt"
fail=0
step() {
  name="$1"; expected="$2"
  before=$(wc -l < "$LOG")
  echo "===== $name" >> "$EV/gradle.log"
  "$GRADLEW" -p "$FIX" --init-script "$FIX/mirror.init.gradle" --console=plain :runtime:bundleDebugJavaScript >> "$EV/gradle.log" 2>&1
  rc=$?
  after=$(wc -l < "$LOG")
  if [ $rc -ne 0 ]; then r=FAILED; elif [ "$after" -gt "$before" ]; then r=RAN; else r=UP-TO-DATE; fi
  if [ "$r" = "$expected" ]; then ok=OK; else ok=MISMATCH; fail=1; fi
  echo "$name: $r (expected $expected) $ok" | tee -a "$EV/results.txt"
}
rnd() { head -c 64 /dev/urandom > "$1"; }
rnd "$APP/src/landscape.jpg"
step "initial build" RAN
step "no edit" UP-TO-DATE
rnd "$APP/src/PROBE.PNG"; step "add PROBE.PNG" RAN
rnd "$APP/src/PROBE.PNG"; step "change PROBE.PNG" RAN
rnd "$APP/src/other.JPEG"; step "add other.JPEG" RAN
rm "$APP/src/other.JPEG"; step "remove other.JPEG" RAN
rnd "$APP/src/icon.Svg"; step "add icon.Svg" RAN
rnd "$APP/src/pic.WebP"; step "add pic.WebP" RAN
rnd "$APP/src/photo.JPG"; step "add photo.JPG" RAN
rnd "$APP/src/landscape.jpg"; step "change landscape.jpg (control)" RAN
rnd "$APP/src/new.png"; step "add new.png (control)" RAN
echo "export const value = 2" > "$APP/src/index.ts"; step "change index.ts (control)" RAN
rnd "$APP/src/notes.txt"; step "add notes.txt (non-image)" UP-TO-DATE
rnd "$APP/src/archive.PNGX"; step "add archive.PNGX (non-image)" UP-TO-DATE
mkdir -p "$APP/node_modules/pkg"; rnd "$APP/node_modules/pkg/A.PNG"; step "add node_modules/pkg/A.PNG (excluded)" UP-TO-DATE
mkdir -p "$APP/android/res"; rnd "$APP/android/res/B.PNG"; step "add android/res/B.PNG (excluded)" UP-TO-DATE
mkdir -p "$APP/.nitro/x"; rnd "$APP/.nitro/x/C.JPG"; step "add .nitro/x/C.JPG (excluded)" UP-TO-DATE
step "no edit (final)" UP-TO-DATE
grep -E "Task :runtime:bundleDebugJavaScript|BUILD|FAILURE|error:" "$EV/gradle.log" | tail -n 60 > "$EV/task-lines.txt"
echo "fake bun invocations: $(wc -l < "$LOG")"
if [ $fail -ne 0 ]; then echo "RESULT: MISMATCHES FOUND"; grep -iE "what went wrong" -A3 "$EV/gradle.log" | head -n 12; exit 1; fi
echo "RESULT: ALL EXPECTATIONS MET"
