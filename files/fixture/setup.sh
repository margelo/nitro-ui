set -euo pipefail
SRC=packages/nitro-ui-renderer/Sources/NitroUIRenderer
cp "$SRC/Components/NativeContainerView.swift" "$SRC/Components/ShadowLayers.swift" "$SRC/UIColor+initRGBA.swift" fixture/Sources/Renderer/
if grep -q 'private var borderView' "$SRC/Components/NativeContainerView.swift"; then
  cp fixture/variants/head.swift.txt fixture/Sources/Renderer/BorderAccess.swift
  echo "variant: head"
else
  cp fixture/variants/base.swift.txt fixture/Sources/Renderer/BorderAccess.swift
  echo "variant: base"
fi
ls fixture/Sources/Renderer
