set -euo pipefail
F=fixture/glass-tint
mkdir -p $F/Sources/NitroUIRenderer $F/Sources/NitroGlassFixture
cp packages/nitro-ui-renderer/Sources/NitroUIRenderer/UIColor+initRGBA.swift $F/Sources/NitroUIRenderer/
cp packages/nitro-ui-glass/ios/HybridNativeLiquidGlassView.swift $F/Sources/NitroGlassFixture/
xcodebuild -version
SDK=$(xcrun --sdk iphonesimulator --show-sdk-version)
echo "iphonesimulator SDK $SDK"
if [ "${SDK%%.*}" -ge 26 ]; then
  cp packages/nitro-ui-glass/ios/LiquidGlassEffectView.swift $F/Sources/NitroGlassFixture/
  echo "using real LiquidGlassEffectView.swift"
else
  cp $F/doubles/LiquidGlassEffectView.swift $F/Sources/NitroGlassFixture/
  echo "using LiquidGlassEffectView double (SDK < 26)"
fi
chmod +x $F/run.sh