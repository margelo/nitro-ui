// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "MMKVCheck",
  platforms: [.macOS(.v13)],
  dependencies: [
    .package(url: "https://github.com/Tencent/MMKV.git", exact: "2.4.2")
  ],
  targets: [
    .executableTarget(
      name: "MMKVCheck",
      dependencies: [.product(name: "MMKVAppExtension-static", package: "MMKV")],
      path: "Sources/MMKVCheck",
      cxxSettings: [.headerSearchPath("include")],
      linkerSettings: [.linkedFramework("Foundation")]
    )
  ],
  cxxLanguageStandard: .cxx20
)
