set -euo pipefail
if [ ! -f packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/StartupViews.kt ]; then rm -f packages/nitro-ui-runtime/android/src/test/java/com/margelo/nitro/navigation/StartupTabBarTest.kt; echo 'base: StartupViews absent, probe removed'; exit 0; fi
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1 || { tail -n 20 /tmp/sdkmanager.log; exit 1; }
bun install --frozen-lockfile --ignore-scripts > /tmp/bun-install.log 2>&1 || { tail -n 20 /tmp/bun-install.log; exit 1; }
bun run prepare-native > /tmp/prepare.log 2>&1 || { tail -n 30 /tmp/prepare.log; exit 1; }
bash scripts/android/setup-maven-mirror.sh
echo 'setup done'