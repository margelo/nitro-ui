set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > "${EVIDENCE_DIR:-/tmp}/sdkmanager.log" 2>&1 || { tail -20 "${EVIDENCE_DIR:-/tmp}/sdkmanager.log"; exit 1; }
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh
chmod +x ft_run.sh