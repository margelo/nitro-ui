// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "GlassA11yProbe",
  platforms: [.iOS(.v16)],
  products: [
    .library(name: "GlassA11y", targets: ["GlassA11y"]),
    .library(name: "GlassA11yDummy", targets: ["GlassA11yDummy"]),
  ],
  targets: [
    .target(name: "GlassA11y", path: "Sources/GlassA11y"),
    .target(name: "GlassA11yDummy", path: "Sources/GlassA11yDummy"),
    .testTarget(name: "GlassA11yTests", dependencies: ["GlassA11y"], path: "Tests/GlassA11yTests"),
  ],
  swiftLanguageModes: [.v5]
)
