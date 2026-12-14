set -euo pipefail
if [ ! -f packages/nitro-ui-navigation/android/src/main/java/com/margelo/nitro/navigation/StackAnimations.kt ]; then echo 'base: feature absent, skipping setup'; exit 0; fi
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh