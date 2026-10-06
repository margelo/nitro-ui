// swift-tools-version: 6.4

import PackageDescription
import Foundation

let staticFramework = ProcessInfo.processInfo.environment["REACT_NITRO_STATIC_FRAMEWORK"] == "1"
let hermesDirectory = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../react-nitro-hermes").path

let package = Package(
    name: "ReactNitroRuntime",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "ReactNitroRuntime", targets: ["ReactNitroRuntime"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-yoga"),
        .package(path: "../react-nitro-hermes"),
        .package(path: "../nitro-modules"),
        .package(path: "../react-nitro-core"),
        .package(path: "../react-nitro-networking"),
        .package(path: "../react-nitro-renderer"),
    ],
    targets: [
        .target(
            name: "ReactNitroStaticFramework",
            dependencies: [.product(name: "Hermes", package: "react-nitro-hermes")],
            path: "StaticFramework",
            sources: ["framework.c", "Install.cpp"],
            publicHeadersPath: "include",
            cSettings: [
                .define("STATIC_HERMES"),
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-I\(hermesDirectory)/Generated/include", "-I\(hermesDirectory)/hermes/include", "-fno-strict-aliasing", "-fno-strict-overflow"]),
            ],
            cxxSettings: [.define("NDEBUG", .when(configuration: .release))]
        ),
        .target(
            name: "ReactNitroRuntimeCxx",
            dependencies: [
                .product(name: "ReactNitroYoga", package: "react-nitro-yoga"),
                .product(name: "Hermes", package: "react-nitro-hermes"),
                .product(name: "NitroModules", package: "nitro-modules"),
                .product(name: "ReactNitroCore", package: "react-nitro-core"),
                .product(name: "ReactNitroNetworking", package: "react-nitro-networking"),
                .product(name: "ReactNitroRenderer", package: "react-nitro-renderer"),
            ] + (staticFramework ? [.target(name: "ReactNitroStaticFramework")] : []),
            cxxSettings: [.unsafeFlags(["-Wno-nullability-extension"])] +
                (staticFramework ? [.define("REACT_NITRO_STATIC_FRAMEWORK", .when(configuration: .release))] : [])
        ),
        .target(
            name: "ReactNitroRuntime",
            dependencies: [
                "ReactNitroRuntimeCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            swiftSettings: [
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
    ],
    cLanguageStandard: .gnu11,
    cxxLanguageStandard: .cxx20
)
