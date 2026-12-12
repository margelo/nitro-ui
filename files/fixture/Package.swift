// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Fixture",
  platforms: [.iOS(.v16)],
  products: [
    .library(name: "NitroModules", targets: ["NitroModules"]),
    .library(name: "Renderer", targets: ["Renderer"]),
  ],
  targets: [
    .target(name: "NitroModules", swiftSettings: [.swiftLanguageMode(.v5)]),
    .target(
      name: "Renderer",
      dependencies: ["NitroModules"],
      swiftSettings: [.swiftLanguageMode(.v5), .enableUpcomingFeature("InternalImportsByDefault")]
    ),
    .testTarget(name: "RendererTests", dependencies: ["Renderer"], swiftSettings: [.swiftLanguageMode(.v5)]),
  ]
)
