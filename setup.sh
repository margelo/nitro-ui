git submodule update --init --depth 1 packages/nitro-hermes/hermes > "$EVIDENCE_DIR/setup-submodule.log" 2>&1
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > "$EVIDENCE_DIR/setup-sdk.log" 2>&1 < /dev/null || (yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > "$EVIDENCE_DIR/setup-sdk2.log" 2>&1)
bun install --frozen-lockfile --ignore-scripts > "$EVIDENCE_DIR/setup-bun.log" 2>&1
bun run prepare-native > "$EVIDENCE_DIR/setup-prepare.log" 2>&1
bash scripts/android/setup-maven-mirror.sh
echo setup done