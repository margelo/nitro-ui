set -e
mkdir -p fixture/Sources/ImageFixture
cp packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/Image/CustomImageView.swift fixture/Sources/ImageFixture/
cp packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/Image/ViewLifecycleDelegate.swift fixture/Sources/ImageFixture/
chmod +x fixture/run.sh
xcodebuild -version