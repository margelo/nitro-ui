#!/usr/bin/env bash
set -uo pipefail
REPO=$PWD
E=${EVIDENCE_DIR:-/tmp/evidence}
mkdir -p "$E"
if [ -f packages/nitro-ui-cli/tests/createModule.test.ts ]; then
  (cd packages/nitro-ui-cli && bun test tests/createModule.test.ts) > "$E/createModule-test.log" 2>&1
  echo "createModule.test exit=$?"; tail -5 "$E/createModule-test.log"
else
  echo 'createModule.test.ts absent on this side'
fi
APP=$REPO/.review-app
rm -rf "$APP"; mkdir -p "$APP"; echo '{}' > "$APP/package.json"
bun .review/scaffold.ts "$APP" > "$E/scaffold.log" 2>&1; echo "scaffold exit=$?"; tail -3 "$E/scaffold.log"
M=$APP/Modules/Greeter
echo '--- scaffold sources ---'
cat "$M/src/Greeter.nitro.ts" "$M/ios/HybridGreeter.swift" "$M/android/src/main/java/com/margelo/nitro/app/greeter/HybridGreeter.kt"
NITROGEN=$(find "$REPO/node_modules" "$REPO/packages/nitro-ui-cli/node_modules" -maxdepth 1 -name nitrogen -print -quit 2>/dev/null)
echo "nitrogen=$NITROGEN"
(cd "$M" && bun "$NITROGEN/bin/nitrogen.js" . --out nitrogen/generated) > "$E/nitrogen.log" 2>&1
echo "nitrogen exit=$?"; tail -8 "$E/nitrogen.log"
echo '--- generated spec files ---'
find "$M/nitrogen/generated" -name 'HybridGreeterSpec*' | sed "s|$M/||" | sort
echo '--- message/getMessage in generated Swift/Kotlin ---'
grep -rn -i 'message' "$M/nitrogen/generated" --include='*.swift' --include='*.kt' | sed "s|$M/||" | head -40
cp -r "$M/nitrogen/generated" "$E/generated" 2>/dev/null || true
