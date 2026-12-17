#!/usr/bin/env bash
set -euo pipefail

# Verify the manifest outside the fork's build, then install with a fresh app identity.
arm=$1
apk=$2
destination=$3
manifest="$RUNNER_TEMP/$arm-manifest.xml"
"$ANDROID_HOME/cmdline-tools/latest/bin/apkanalyzer" manifest print "$apk" > "$manifest"
python3 -I - "$manifest" "$arm" <<'PY'
import sys
from xml.etree import ElementTree

root = ElementTree.parse(sys.argv[1]).getroot()
android = "{http://schemas.android.com/apk/res/android}"
if root.get("package") != "com.margelo.nitroui.example." + sys.argv[2] or root.get(android + "sharedUserId"):
    raise SystemExit("Expected the benchmark package with its own application UID.")
app = root.find("application")
if app is None or app.get(android + "debuggable", "false") != "false" or root.find("instrumentation") is not None:
    raise SystemExit("Expected a non-debuggable application APK.")
PY
key="$RUNNER_TEMP/$arm.jks"
keytool -genkeypair -alias benchmark -keyalg RSA -keysize 2048 -validity 2 \
  -keystore "$key" -storepass ephemeral -keypass ephemeral -dname "CN=ADC benchmark" -noprompt
signer="$ANDROID_HOME/build-tools/36.0.0/apksigner"
"$signer" sign --ks "$key" --ks-pass pass:ephemeral --key-pass pass:ephemeral --v4-signing-enabled false --out "$destination" "$apk"
"$signer" verify "$destination"
