set -euo pipefail
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1 || { tail -n 20 /tmp/sdkmanager.log; exit 1; }
bun install --frozen-lockfile --ignore-scripts > /tmp/bun.log 2>&1 || { tail -n 20 /tmp/bun.log; exit 1; }
bun run prepare-native > /tmp/prepare.log 2>&1 || { tail -n 30 /tmp/prepare.log; exit 1; }
bash scripts/android/setup-maven-mirror.sh > /tmp/mirror.log 2>&1 || { tail -n 20 /tmp/mirror.log; exit 1; }
echo setup-ok