set -euo pipefail
mkdir -p /tmp/kt
cd /tmp/kt
curl -fsSL -o k.zip https://github.com/JetBrains/kotlin/releases/download/v2.1.0/kotlin-compiler-2.1.0.zip
unzip -q k.zip
/tmp/kt/kotlinc/bin/kotlinc -version 2>&1 | tail -1