// swift-tools-version: 6.4
import Foundation
import PackageDescription

let repositoryRoot = ProcessInfo.processInfo.environment["NITRO_TEST_REPOSITORY_ROOT"]!
let package = Package(
  name: "CallSyncThrowsProbe",
  platforms: [.macOS(.v13)],
  dependencies: [
    .package(path: "\(repositoryRoot)/packages/nitro-modules"),
    .package(path: "\(repositoryRoot)/packages/nitro-modules-swift-bridge"),
  ],
  targets: [
    .target(
      name: "CallbackTestsAppleCxx",
      dependencies: [.product(name: "NitroModules", package: "nitro-modules")]),
    .target(
      name: "CallbackTests",
      dependencies: [
        "CallbackTestsAppleCxx", .product(name: "NitroModules", package: "nitro-modules"),
      ], path: "Generated",
      exclude: [
        "CallbackTests-Swift-Cxx-Bridge.cpp", "CallbackTests-Swift-Cxx-Bridge.hpp",
        "CallbackTests-Swift-Cxx-Umbrella.hpp",
      ],
      swiftSettings: [
        .enableUpcomingFeature("InternalImportsByDefault"),
        .enableUpcomingFeature("MemberImportVisibility"), .interoperabilityMode(.Cxx),
        .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
      ]),
    .target(
      name: "CallbackTestsSwiftBridge",
      dependencies: [
        "CallbackTests", "CallbackTestsAppleCxx",
        .product(name: "NitroModulesSwiftBridge", package: "nitro-modules-swift-bridge"),
      ], cxxSettings: [.unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"])]),
    .executableTarget(
      name: "Probe", dependencies: ["CallbackTests", "CallbackTestsSwiftBridge"],
      swiftSettings: [.interoperabilityMode(.Cxx)]),
  ],
  cxxLanguageStandard: .cxx20
)
