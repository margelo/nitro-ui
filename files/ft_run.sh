#!/usr/bin/env bash
set -u
E="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$E"
cd apps/example/android
INIT=../../../scripts/android/older-serialization.init.gradle

echo "== 1. plain: does kotlinx-serialization-json appear on runtime classpaths? =="
./gradlew -q :runtime:dependencies --configuration debugRuntimeClasspath > "$E/plain-runtime-debugRuntime.txt" 2>&1; echo "exit=$?"
grep -m3 'kotlinx-serialization-json' "$E/plain-runtime-debugRuntime.txt" || echo "runtime debugRuntimeClasspath: no kotlinx-serialization-json"
./gradlew -q :app:dependencies --configuration releaseRuntimeClasspath > "$E/plain-app-releaseRuntime.txt" 2>&1; echo "exit=$?"
grep -m3 'kotlinx-serialization-json' "$E/plain-app-releaseRuntime.txt" || echo "app releaseRuntimeClasspath: no kotlinx-serialization-json"

echo "== 2. with older serialization: dependency resolution =="
./gradlew --init-script $INIT -q :runtime:dependencies --configuration debugRuntimeClasspath > "$E/old-runtime-debugRuntime.txt" 2>&1; echo "exit=$?"
grep -m3 'kotlinx-serialization-json' "$E/old-runtime-debugRuntime.txt"
./gradlew --init-script $INIT -q :app:dependencies --configuration releaseRuntimeClasspath > "$E/old-app-releaseRuntime.txt" 2>&1; echo "exit=$?"
grep -m3 'kotlinx-serialization-json' "$E/old-app-releaseRuntime.txt"

echo "== 3. with older serialization: :runtime:compileDebugKotlin =="
./gradlew --init-script $INIT :runtime:compileDebugKotlin > "$E/old-compileDebugKotlin.txt" 2>&1; rc=$?
echo "compileDebugKotlin exit=$rc"
grep -E -m5 'Could not resolve|strictly|BUILD (SUCCESSFUL|FAILED)|What went wrong' "$E/old-compileDebugKotlin.txt"

echo "== 4. with older serialization: :app:compileReleaseKotlin (release path the author used) =="
./gradlew --init-script $INIT :app:compileReleaseKotlin -x externalNativeBuildRelease > "$E/old-app-compileRelease.txt" 2>&1; rc2=$?
echo "app compileReleaseKotlin exit=$rc2"
grep -E -m5 'Could not resolve|strictly|BUILD (SUCCESSFUL|FAILED)|What went wrong|not found' "$E/old-app-compileRelease.txt"
exit 0
