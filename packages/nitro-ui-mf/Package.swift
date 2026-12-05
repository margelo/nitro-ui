// swift-tools-version: 6.4

import Foundation
import PackageDescription

// Nitrogen generates the bindings, and this manifest owns the targets.
// The nitro-ui CLI copies it into the app next to links to this package's directories.

let name = "NitroFederation"
let generated = "nitrogen/generated"

let nitroModules: Target.Dependency = .product(name: "NitroModules", package: "nitro-core")

let cxxSettings: [CXXSetting] = [
  .define("DEBUG", .when(configuration: .debug)),
  .define("NDEBUG", .when(configuration: .release)),
  .disableWarning("nullability-extension"),
]

let swiftSettings: [SwiftSetting] = [
  // Implementations run synchronously on the host's main thread.
  .swiftLanguageMode(.v5),
  .unsafeFlags(["-strict-concurrency=minimal"]),
  .enableUpcomingFeature("InternalImportsByDefault"),
  .enableUpcomingFeature("MemberImportVisibility"),
  .interoperabilityMode(.Cxx),
  .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
  .unsafeFlags([
    "-Xfrontend", "-clang-header-expose-module",
    "-Xfrontend", "NitroModules=NitroModules-Swift.h",
  ]),
]

/// The C++ that nitrogen generates for both platforms.
let sharedCxx: Target = .target(
  name: "\(name)Cxx",
  dependencies: [nitroModules],
  path: "\(generated)/shared/c++",
  exclude: ["include"],
  publicHeadersPath: "include",
  cxxSettings: cxxSettings
)

/// Apple glue that lets Swift see the shared C++.
let appleCxx: Target = .target(
  name: "\(name)AppleCxx",
  dependencies: [.target(name: sharedCxx.name), nitroModules],
  path: "\(generated)/apple/\(name)AppleCxx",
  cxxSettings: cxxSettings
)

/// The Swift implementation in ios/ and the Swift specs that nitrogen generates.
let swiftSources = ["ios", "\(generated)/apple/swift"]
let swift: Target = .target(
  name: name,
  dependencies: [.target(name: appleCxx.name), nitroModules],
  path: ".",
  exclude: excludes(in: ".", keeping: swiftSources),
  sources: swiftSources,
  cxxSettings: cxxSettings,
  swiftSettings: swiftSettings
)

/// The C++ that calls the Swift implementation and registers it with Nitro.
let bridgeSources = ["c++", "\(name)-Swift-Cxx-Bridge.cpp", "\(name)Autolinking.cpp"]
let swiftBridge: Target = .target(
  name: "\(name)SwiftBridge",
  dependencies: [.target(name: swift.name), .target(name: appleCxx.name), nitroModules],
  path: "\(generated)/apple",
  exclude: excludes(in: "\(generated)/apple", keeping: bridgeSources) + ["c++/include"],
  sources: bridgeSources,
  publicHeadersPath: "c++/include",
  cxxSettings: cxxSettings + [
    .unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"])
  ]
)

let package = Package(
  name: name,
  platforms: [.iOS(.v16), .macOS(.v13)],
  products: [
    .library(name: name, targets: [sharedCxx.name, swift.name, swiftBridge.name])
  ],
  dependencies: [
    .package(path: "../nitro-core")
  ],
  targets: [sharedCxx, appleCxx, swift, swiftBridge],
  cxxLanguageStandard: .cxx20
)

/// Lists the entries under `path` that aren't `sources` or their parent directories.
/// A target whose sources sit in several directories has to exclude everything else under its path.
func excludes(in path: String, keeping sources: [String]) -> [String] {
  var parents: Set<String> = [""]
  for source in sources {
    var components = source.split(separator: "/").dropLast()
    while !components.isEmpty {
      parents.insert(components.joined(separator: "/"))
      components = components.dropLast()
    }
  }

  let root = URL(fileURLWithPath: Context.packageDirectory).appendingPathComponent(path)

  return parents.sorted().flatMap { parent in
    let directory = root.appendingPathComponent(parent).path
    let entries = (try? FileManager.default.contentsOfDirectory(atPath: directory)) ?? []

    return entries.sorted().compactMap { entry in
      let entryPath = parent.isEmpty ? entry : "\(parent)/\(entry)"
      let isKept = entry.hasPrefix(".") || sources.contains(entryPath) || parents.contains(entryPath)
      return isKept ? nil : entryPath
    }
  }
}
