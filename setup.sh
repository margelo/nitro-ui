set -e
mkdir -p "${EVIDENCE_DIR:-/tmp/evidence}"
git submodule update --init --depth 1 packages/nitro-hermes/hermes
set +e
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdk.log 2>&1
echo "sdkmanager exit: $?"
tr '\r' '\n' < /tmp/sdk.log | grep -iE 'error|warning|exception|fail' | head -20
set -e
ls -d "$ANDROID_HOME/platforms/android-36" "$ANDROID_HOME/ndk/29.0.14206865" "$ANDROID_HOME/cmake/3.22.1"
bun install --frozen-lockfile --ignore-scripts > /tmp/bun-install.log 2>&1 || (tail -30 /tmp/bun-install.log; exit 1)
bun run prepare-native > /tmp/prepare.log 2>&1 || (tail -40 /tmp/prepare.log; exit 1)
bash scripts/android/setup-maven-mirror.sh
echo setup-ok