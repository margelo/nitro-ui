#!/usr/bin/env bash
set -euo pipefail
B=bench/multipart
mkdir -p "$B/tools" "$B/out" "$B/head"
curl -fsSL -o "$B/tools/kotlinc.zip" https://github.com/JetBrains/kotlin/releases/download/v2.1.0/kotlin-compiler-2.1.0.zip
if command -v unzip >/dev/null; then
  unzip -q -o "$B/tools/kotlinc.zip" -d "$B/tools"
else
  (cd "$B/tools" && jar xf kotlinc.zip)
fi
chmod +x "$B/tools/kotlinc/bin/"*
KC="$B/tools/kotlinc/bin/kotlinc"
cp packages/nitro-networking/android/src/main/java/com/margelo/nitro/networking/MultipartBody.kt "$B/head/MultipartBody.kt"
echo "== head vs base MultipartBody.kt diff (sanity) =="
diff "$B/base/MultipartBody.kt" "$B/head/MultipartBody.kt" | head -20 || true
for arm in base head; do
  "$KC" -nowarn "$B"/stubs/*.kt "$B/$arm/MultipartBody.kt" "$B/Bench.kt" -include-runtime -d "$B/out/$arm.jar"
done
ls -l "$B/out"
