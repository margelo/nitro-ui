set -euo pipefail
git submodule update --init --depth 1 packages/nitro-hermes/hermes
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdk.log 2>&1 || (tail -20 /tmp/sdk.log; exit 1)
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || (tail -40 /tmp/install.log; exit 1)
bun run prepare-native > /tmp/prepare.log 2>&1 || (tail -40 /tmp/prepare.log; exit 1)
bash scripts/android/setup-maven-mirror.sh