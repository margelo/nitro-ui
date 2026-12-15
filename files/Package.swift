// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "ScaleFixture",
  platforms: [.iOS(.v16), .macOS(.v13)],
  targets: [
    .target(
      name: "NitroLayout",
      path: "packages/nitro-ui-layout",
      sources: ["Sources/NitroLayout"],
      publicHeadersPath: "include"
    ),
    .target(
      name: "NitroLayoutYoga",
      dependencies: ["NitroLayout"],
      path: "packages/nitro-ui-layout-yoga",
      sources: ["Sources", "yoga/yoga"],
      publicHeadersPath: "include",
      cxxSettings: [.headerSearchPath("yoga")]
    ),
    .testTarget(
      name: "LayoutScaleTests",
      dependencies: ["NitroLayout", "NitroLayoutYoga"],
      path: "LayoutScaleTests"
    ),
  ],
  cxxLanguageStandard: .cxx20
)
