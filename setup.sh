set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
SDK="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
"$SDK/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /dev/null 2>&1 || echo 'sdkmanager returned nonzero'
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh