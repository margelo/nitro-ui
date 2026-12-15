set -e
mkdir -p harness/src/main/java/com/margelo/nitro/renderer
cp packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/NitroScrollView.kt harness/src/main/java/com/margelo/nitro/renderer/
cp packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/GestureHost.kt harness/src/main/java/com/margelo/nitro/renderer/
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
echo "sdk.dir=$SDK" > harness/local.properties
ls "$SDK/platforms" || true
chmod +x harness/run.sh apps/example/android/gradlew
cd harness && ../apps/example/android/gradlew --no-daemon --console=plain -q help > /dev/null