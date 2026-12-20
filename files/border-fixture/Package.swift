// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "BorderFixture",
  platforms: [.iOS(.v16), .macOS(.v13)],
  products: [.library(name: "Lib", targets: ["Lib"])],
  targets: [
    .target(name: "NitroModules"),
    .target(
      name: "Lib",
      dependencies: ["NitroModules"],
      swiftSettings: [.enableUpcomingFeature("InternalImportsByDefault")]
    ),
    .testTarget(name: "LibTests", dependencies: ["Lib"]),
  ],
  swiftLanguageModes: [.v5]
)
