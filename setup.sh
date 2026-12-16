set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1 || { tail -n 30 /tmp/sdkmanager.log; exit 1; }
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh
gh="${GRADLE_USER_HOME:-$HOME/.gradle}"; mkdir -p "$gh/init.d"; cp scripts/android/zz-plugin-mirror.init.gradle "$gh/init.d/"