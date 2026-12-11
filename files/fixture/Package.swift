// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "ImageFixture",
  platforms: [.iOS(.v16)],
  products: [.library(name: "ImageFixture", targets: ["ImageFixture"])],
  targets: [
    .target(
      name: "ImageFixture",
      swiftSettings: [
        .swiftLanguageMode(.v5),
        .enableUpcomingFeature("InternalImportsByDefault"),
        .unsafeFlags(["-strict-concurrency=minimal"]),
      ]
    ),
    .testTarget(
      name: "ImageFixtureTests",
      dependencies: ["ImageFixture"],
      swiftSettings: [.swiftLanguageMode(.v5), .unsafeFlags(["-strict-concurrency=minimal"])]
    ),
  ]
)
