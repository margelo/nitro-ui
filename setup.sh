git submodule update --init --depth 1 packages/nitro-hermes/hermes
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > "$EVIDENCE_DIR/sdkmanager.log" 2>&1 || true
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh
cd apps/example/android
for i in 1 2 3; do
  if ./gradlew help --console=plain > "$EVIDENCE_DIR/warm-$i.log" 2>&1; then echo "warm ok on $i"; break; fi
  echo "warm attempt $i failed"; grep -m4 -E 'Could not (GET|HEAD|resolve)|status code|timed out|reset|refused' "$EVIDENCE_DIR/warm-$i.log" | cut -c1-220
  if [ "$i" -ge 2 ]; then rm -f "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/maven-central-mirror.init.gradle"; fi
  sleep $((i * 20))
done
exit 0