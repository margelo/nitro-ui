set -e
chmod +x fixture/fakebun.sh fixture/run.sh packages/nitro-ui-cli/android/project/gradlew
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
echo "sdk.dir=$SDK" > fixture/local.properties
API=$(ls "$SDK/platforms" 2>/dev/null | sed -n 's/^android-\([0-9][0-9]*\)$/\1/p' | sort -n | tail -1)
echo "compileSdk=$API"
printf 'org.gradle.jvmargs=-Xmx3g -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nfixtureCompileSdk=%s\n' "${API:-35}" > fixture/gradle.properties
mkdir -p fixture/config
ROOT=$(pwd)
BUN=$(command -v bun || echo /usr/bin/true)
cat > fixture/config/packages.json <<EOF
{
  "projectRoot": "$ROOT/fixture/app",
  "androidProject": "$ROOT/fixture",
  "otaEnabled": false,
  "cliDirectory": "$ROOT/fixture/cli",
  "bundlerDirectory": "$ROOT/fixture/bundler",
  "bun": "$ROOT/fixture/fakebun.sh",
  "hermescPath": "$BUN",
  "shermesPath": "$BUN",
  "packages": {},
  "modules": []
}
EOF
mkdir -p "${EVIDENCE_DIR:-/tmp/evidence}"
packages/nitro-ui-cli/android/project/gradlew -p fixture --console=plain :runtime:tasks > "${EVIDENCE_DIR:-/tmp/evidence}/warmup.log" 2>&1 || { tail -n 40 "${EVIDENCE_DIR:-/tmp/evidence}/warmup.log"; exit 1; }
grep -m1 bundleDebugJavaScript "${EVIDENCE_DIR:-/tmp/evidence}/warmup.log"