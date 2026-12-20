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
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
ok=0
for i in 1 2 3 4; do
  if packages/nitro-ui-cli/android/project/gradlew -p fixture --init-script "$ROOT/fixture/mirror.init.gradle" --console=plain :runtime:tasks --all > "$EV/warmup-$i.log" 2>&1; then ok=1; cp "$EV/warmup-$i.log" "$EV/warmup.log"; break; fi
  echo "warmup attempt $i failed"; grep -E "What went wrong" -A4 "$EV/warmup-$i.log" | head -n 8
  sleep 30
done
if [ $ok -ne 1 ]; then tail -n 40 "$EV/warmup-4.log"; exit 1; fi
grep -m1 bundleDebugJavaScript "$EV/warmup.log"