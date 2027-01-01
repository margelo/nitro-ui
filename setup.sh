set -e
bun install --frozen-lockfile --ignore-scripts
git submodule update --init --depth 1 packages/nitro-hermes/hermes
bun run prepare-native
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1'