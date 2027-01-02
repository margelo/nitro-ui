#!/usr/bin/env bash
set -u
EV="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$EV"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
GW="$PWD/packages/nitro-ui-cli/android/project/gradlew"
TASKS=""
for d in review-probe/in/*/; do n=$(basename "$d"); TASKS="$TASKS images_$n"; done
"$GW" -p review-probe --continue --no-daemon --console=plain $TASKS > "$EV/gradle.log" 2>&1
echo "gradle exit $?"
grep -E "Cannot convert|ERROR @|Execution failed" "$EV/gradle.log" | head -30
AAPT="$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1)aapt2"
JAR="$SDK/platforms/android-36/android.jar"
echo "aapt2=$AAPT jar=$([ -f "$JAR" ] && echo yes || echo no)"
A=review-probe/build/aapt; rm -rf "$A"; mkdir -p "$A"
printf '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.probe"/>\n' > "$A/AndroidManifest.xml"
SUM=""
for d in review-probe/in/*/; do
  n=$(basename "$d")
  f="review-probe/build/probe/out/$n/drawable/nitro_image_$n.xml"
  taskfail=$(grep -q "Execution failed for task ':images_$n'" "$EV/gradle.log" && echo TASK_FAILED || echo TASK_OK)
  if [ ! -f "$f" ]; then SUM="$SUM\nCASE $n $taskfail NO_OUTPUT"; continue; fi
  cp "$f" "$EV/$n.xml"
  colors=$(grep -oE '(fillColor|strokeColor|android:color)="[^"]*"' "$f" | tr '\n' ' ')
  mkdir -p "$A/$n"
  if ! "$AAPT" compile -o "$A/$n" "$f" > "$A/$n.log" 2>&1; then res="COMPILE_FAIL $(grep -o 'error:.*' "$A/$n.log" | head -1 | head -c 160)";
  elif "$AAPT" link -o "$A/$n.apk" -I "$JAR" --manifest "$A/AndroidManifest.xml" "$A/$n"/*.flat > "$A/$n.log" 2>&1; then res="LINK_PASS";
  else res="LINK_FAIL $(grep -o 'error:.*' "$A/$n.log" | head -1 | head -c 160)"; fi
  SUM="$SUM\nCASE $n $taskfail colors=[$colors] AAPT=$res"
done
echo "--- summary"; printf "$SUM\n"
