// swift-tools-version: 6.4
import Foundation
import PackageDescription

let manifest = URL(fileURLWithPath: #filePath)
let directory = manifest.deletingLastPathComponent()
struct SourceManifest: Decodable {
  let files: [String]
}
let list = directory.appendingPathComponent("package.json")
let data = try Data(contentsOf: list)
let sourceManifest = try JSONDecoder().decode(SourceManifest.self, from: data)
let upstream = sourceManifest.files.filter { path in
  path.hasPrefix("lynx/") && (path.hasSuffix(".cc") || path.hasSuffix(".c") || path.hasSuffix(".cpp"))
}

let package = Package(
  name: "NitroLayoutStarlight",
  platforms: [.iOS(.v16), .macOS(.v13)],
  products: [.library(name: "NitroLayoutProvider", targets: ["NitroLayoutStarlight"])],
  dependencies: [.package(path: "../react-nitro-layout")],
  targets: [
    .target(
      name: "NitroLayoutStarlight",
      dependencies: [.product(name: "NitroLayout", package: "react-nitro-layout")],
      path: ".",
      sources: ["Sources"] + upstream,
      publicHeadersPath: "include",
      cSettings: [
        .define("NDEBUG", .when(configuration: .release)),
        .headerSearchPath("Generated"),
        .headerSearchPath("lynx"),
      ])
  ],
  cLanguageStandard: .gnu11,
  cxxLanguageStandard: .cxx20
)
