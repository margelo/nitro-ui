// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "GlassA11yProbe",
  platforms: [.iOS(.v16)],
  products: [.library(name: "GlassA11y", targets: ["GlassA11y"])],
  targets: [
    .target(name: "GlassA11y", path: "Sources/GlassA11y", swiftSettings: [.swiftLanguageMode(.v5)]),
    .testTarget(name: "GlassA11yTests", dependencies: ["GlassA11y"], path: "Tests/GlassA11yTests", swiftSettings: [.swiftLanguageMode(.v5)]),
  ]
)
