// swift-tools-version: 6.0
import PackageDescription

let settings: [SwiftSetting] = [
  .swiftLanguageMode(.v5),
  .unsafeFlags(["-strict-concurrency=minimal"]),
  .enableUpcomingFeature("InternalImportsByDefault"),
]

let package = Package(
  name: "NitroGlassFixture",
  platforms: [.iOS(.v16)],
  products: [.library(name: "NitroGlassFixture", targets: ["NitroGlassFixture"])],
  targets: [
    .target(name: "NitroModules", swiftSettings: settings),
    .target(name: "NitroUIRenderer", dependencies: ["NitroModules"], swiftSettings: settings),
    .target(name: "NitroGlassFixture", dependencies: ["NitroModules", "NitroUIRenderer"], swiftSettings: settings),
    .testTarget(name: "NitroGlassFixtureTests", dependencies: ["NitroGlassFixture", "NitroUIRenderer"], swiftSettings: settings),
  ]
)
