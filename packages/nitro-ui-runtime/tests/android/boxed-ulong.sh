#!/usr/bin/env bash
set -euo pipefail

# Pass the runtime release AAR, the R8 jar and the Kotlin stdlib jar.
# Run the lookup outside R8 so its string literals cannot keep the JNI targets alive.
aar=${1:?expected runtime-release.aar}
r8=${2:?expected r8.jar}
kotlin=${3:?expected kotlin-stdlib.jar}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

unzip -p "$aar" proguard.txt > "$work/consumer.pro"
printf '\n-dontwarn org.jetbrains.annotations.**\n' >> "$work/consumer.pro"
java -cp "$r8" com.android.tools.r8.R8 --release --classfile \
  --lib "${JAVA_HOME:?set JAVA_HOME to the JDK directory}" \
  --pg-conf "$work/consumer.pro" --output "$work/minified.jar" "$kotlin"
java -cp "$work/minified.jar" "$(dirname "$0")/BoxedULong.java"
