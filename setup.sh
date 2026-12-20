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
UDID=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print(next(x["udid"] for k,v in d.items() if "iOS" in k for x in v if x["name"].startswith("iPhone")))')
echo "$UDID" > /tmp/border_udid
xcrun simctl boot "$UDID" || true
perl -e 'alarm shift; exec @ARGV' 300 xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || echo 'bootstatus did not finish'
echo "booted $UDID"