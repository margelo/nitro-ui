set -e
SRC=packages/nitro-ui-renderer/Sources/NitroUIRenderer
mkdir -p border-fixture/Sources/Lib
cp "$SRC/Components/NativeContainerView.swift" "$SRC/Components/ShadowLayers.swift" "$SRC/UIColor+initRGBA.swift" border-fixture/Sources/Lib/
if grep -q 'var borderWidth: CGFloat' "$SRC/Components/NativeContainerView.swift"; then
  echo 'side: head (container border properties)'; cp border-helpers/Head.swift.txt border-fixture/Sources/Lib/BorderApply.swift
else
  echo 'side: base (layer border)'; cp border-helpers/Base.swift.txt border-fixture/Sources/Lib/BorderApply.swift
fi
xcodebuild -version