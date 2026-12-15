set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
set +e
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1
echo "sdkmanager exit=$?"
[ -n "$EVIDENCE_DIR" ] && cp /tmp/sdkmanager.log "$EVIDENCE_DIR/" 2>/dev/null
tr '\r' '\n' < /tmp/sdkmanager.log | grep -vE '%|^[[:space:]]*$' | tail -15
ls -d "$ANDROID_HOME"/platforms/* "$ANDROID_HOME"/ndk/* "$ANDROID_HOME"/cmake/* 2>&1 | head -20
df -h . | tail -1
set -e
bun install --frozen-lockfile --ignore-scripts > /tmp/bun-install.log 2>&1 || (tail -30 /tmp/bun-install.log; exit 1)
bun run prepare-native > /tmp/prepare.log 2>&1 || (tail -30 /tmp/prepare.log; exit 1)
bash scripts/android/setup-maven-mirror.sh
echo setup-ok