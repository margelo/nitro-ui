#!/usr/bin/env bash
set -uo pipefail
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
AAPT2=$(ls -d "$SDK"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1)
JAR=$(ls -d "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1)
echo "aapt2=$AAPT2 jar=$JAR"
FIX="$EVIDENCE_DIR/fixture"
W=$(mktemp -d)
mkdir -p "$W/stub/layout"
cat > "$W/stub/layout/glance_default_loading_layout.xml" <<'EOF'
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:layout_width="match_parent" android:layout_height="match_parent"/>
EOF
cat > "$W/AndroidManifest.xml" <<'EOF'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.example.fixture"><uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34"/><application/></manifest>
EOF
set -e
"$AAPT2" compile --dir "$FIX/.nitro/android/widgets-res" -o "$W/gen.zip"
"$AAPT2" compile --dir packages/nitro-ui-widgets/android/src/main/res -o "$W/lib.zip"
"$AAPT2" compile --dir "$W/stub" -o "$W/stub.zip"
set +e
"$AAPT2" link -I "$JAR" --manifest "$W/AndroidManifest.xml" -o "$W/out.apk" "$W/stub.zip" "$W/lib.zip" "$W/gen.zip" --auto-add-overlay > "$EVIDENCE_DIR/aapt2.log" 2>&1
rc=$?
if [ $rc -ne 0 ]; then echo "AAPT2 LINK FAILED rc=$rc"; tail -20 "$EVIDENCE_DIR/aapt2.log"; exit 1; fi
echo "AAPT2 LINK OK"
"$AAPT2" dump xmltree "$W/out.apk" --file res/xml/nitro_widget_weather_now.xml 2>&1 | grep -iE 'previewLayout|initialLayout'
"$AAPT2" dump resources "$W/out.apk" 2>&1 | grep -E 'layout/(nitro_widget_chronometer|nitro_widget_.*_preview)|id/nitro_chronometer' 
exit 0
