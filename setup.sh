set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /dev/null || true
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh
echo "GRADLE_USER_HOME=${GRADLE_USER_HOME:-unset} HOME=$HOME"