set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'ndk;29.0.14206865' 'cmake;3.22.1' > /tmp/sdkmanager.log 2>&1 || { tail -n 30 /tmp/sdkmanager.log; exit 1; }
bun install --frozen-lockfile --ignore-scripts
bun run prepare-native
bash scripts/android/setup-maven-mirror.sh
gh="${GRADLE_USER_HOME:-$HOME/.gradle}"; mkdir -p "$gh/init.d"; cp scripts/android/zz-plugin-mirror.init.gradle "$gh/init.d/"
d=/tmp/robolectric-m2/org/robolectric/android-all-instrumented/14-robolectric-10818077-i7; mkdir -p "$d"
j=android-all-instrumented-14-robolectric-10818077-i7.jar; p=org/robolectric/android-all-instrumented/14-robolectric-10818077-i7/$j
curl -fsSL --retry 6 --retry-delay 15 --retry-all-errors -o "$d/$j" "https://maven-central.storage-download.googleapis.com/maven2/$p" || curl -fsSL --retry 6 --retry-delay 30 --retry-all-errors -o "$d/$j" "https://repo1.maven.org/maven2/$p"
ls -la "$d"