// swift-tools-version: 6.4

import Foundation
import PackageDescription

let name = "RNNitroSQLite"
let generated = "nitrogen/generated"
let publicHeaders = "\(generated)/apple/c++/include"
let sources = [
  "cpp", "ios", "\(generated)/shared/c++", "\(generated)/apple/c++",
  "\(generated)/apple/\(name)Autolinking.cpp",
]
let warnings = [
  "shorten-64-to-32", "comma", "unreachable-code", "conditional-uninitialized",
  "deprecated-declarations", "ambiguous-macro",
]

// Bare-host integration. Nitrogen generates the bindings; this manifest owns the targets.
// TODO: Read SQLite compile options from the app, as react-native-nitro-sqlite does with CocoaPods.
let package = Package(
  name: name,
  platforms: [.iOS(.v16), .macOS(.v13)],
  products: [.library(name: name, targets: [name])],
  dependencies: [
    .package(path: "../nitro-core")
  ],
  targets: [
    .target(
      name: name,
      dependencies: [
        .product(name: "NitroModules", package: "nitro-core")
      ],
      path: ".",
      exclude: excludes(keeping: sources) + ["\(publicHeaders)/module.modulemap"],
      sources: sources,
      publicHeadersPath: publicHeaders,
      cSettings: [
        .define("SQLITE_THREADSAFE", to: "1"),
        .define("SQLITE_ENABLE_RTREE", to: "1"),
        .define("SQLITE_DQS", to: "0"),
        .define("SQLITE_DEFAULT_MEMSTATUS", to: "0"),
        .define("SQLITE_DEFAULT_WAL_SYNCHRONOUS", to: "1"),
        .define("SQLITE_LIKE_DOESNT_MATCH_BLOBS", to: "1"),
        .define("SQLITE_MAX_EXPR_DEPTH", to: "0"),
        .define("SQLITE_OMIT_DEPRECATED", to: "1"),
        .define("SQLITE_OMIT_PROGRESS_CALLBACK", to: "1"),
        .define("SQLITE_OMIT_SHARED_CACHE", to: "1"),
        .define("SQLITE_USE_ALLOCA", to: "1"),
        .define("HAVE_FULLFSYNC", to: "1"),
      ] + warnings.map { .disableWarning($0) },
      cxxSettings: [
        .define("DEBUG", .when(configuration: .debug)),
        .define("NDEBUG", .when(configuration: .release)),
        .headerSearchPath("cpp"),
        .headerSearchPath("cpp/hybridObjects"),
        .headerSearchPath("cpp/sqlite"),
        .headerSearchPath("\(generated)/shared/c++/include"),
        .headerSearchPath("\(generated)/shared/c++/include/\(name)"),
      ] + warnings.map { .disableWarning($0) }
    )
  ],
  cxxLanguageStandard: .cxx20
)

func excludes(keeping sources: [String]) -> [String] {
  var parents: Set<String> = [""]
  for source in sources {
    var components = source.split(separator: "/").dropLast()
    while !components.isEmpty {
      parents.insert(components.joined(separator: "/"))
      components = components.dropLast()
    }
  }
  let root = URL(fileURLWithPath: Context.packageDirectory)
  return parents.sorted().flatMap { parent in
    let entries =
      (try? FileManager.default.contentsOfDirectory(
        atPath: root.appendingPathComponent(parent).path)) ?? []
    return entries.sorted().compactMap { entry in
      let entryPath = parent.isEmpty ? entry : "\(parent)/\(entry)"
      return entry.hasPrefix(".") || sources.contains(entryPath) || parents.contains(entryPath)
        ? nil : entryPath
    }
  }
}
