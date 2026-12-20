set -euo pipefail
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /dev/null
bun install --frozen-lockfile --ignore-scripts > /dev/null
bun run prepare-native > /dev/null
bash scripts/android/setup-maven-mirror.sh