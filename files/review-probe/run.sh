#!/usr/bin/env bash
set -u
EV="${EVIDENCE_DIR:-/tmp/evidence}"; mkdir -p "$EV"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
GW="$PWD/packages/nitro-ui-cli/android/project/gradlew"
"$GW" -p review-probe test --no-daemon --console=plain > "$EV/gradle.log" 2>&1
echo "gradle exit $?"
P=review-probe/build/probe
if [ ! -f "$P/summary.txt" ]; then tail -40 "$EV/gradle.log"; exit 1; fi
AAPT=$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1)aapt2
JAR="$SDK/platforms/android-36/android.jar"
echo "aapt2=$AAPT jar_exists=$([ -f "$JAR" ] && echo yes || echo no)"
mkdir -p "$P/aapt"
cat > "$P/aapt/AndroidManifest.xml" <<'EOF'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.probe"/>
EOF
for f in "$P"/out/*/drawable/*.xml; do
  n=$(basename "$f" .xml)
  rm -rf "$P/aapt/$n"; mkdir -p "$P/aapt/$n"
  if ! "$AAPT" compile -o "$P/aapt/$n" "$f" > "$P/aapt/$n.log" 2>&1; then echo "AAPT $n COMPILE_FAIL $(head -c 200 "$P/aapt/$n.log" | tr '\n' ' ')"; continue; fi
  if "$AAPT" link -o "$P/aapt/$n.apk" -I "$JAR" --manifest "$P/aapt/AndroidManifest.xml" "$P/aapt/$n"/*.flat > "$P/aapt/$n.log" 2>&1; then echo "AAPT $n LINK_PASS"; else echo "AAPT $n LINK_FAIL $(grep -o 'error:.*' "$P/aapt/$n.log" | head -1 | head -c 200)"; fi
done
cp -r "$P" "$EV/probe" 2>/dev/null
echo "--- generated"; cat "$P/summary.txt"
