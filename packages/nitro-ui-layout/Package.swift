// swift-tools-version: 6.4

import Foundation
import PackageDescription

let manifestURL = URL(fileURLWithPath: #filePath)
let packageURL = manifestURL.deletingLastPathComponent()
let hermesURL = packageURL.appendingPathComponent("../nitro-ui-hermes")
let hermesDirectory = hermesURL.path

let package = Package(
    name: "NitroUILayout",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "NitroLayout", targets: ["NitroLayout"]),
        .library(name: "NitroUILayout", targets: ["NitroUILayout"]),
    ],
    dependencies: [
        .package(path: "../nitro-ui-hermes"),
    ],
    targets: [
        .target(
            name: "NitroLayout",
            path: ".",
            sources: ["Sources/NitroLayout"],
            publicHeadersPath: "include",
            cSettings: [
                .define("NDEBUG", .when(configuration: .release)),
            ]
        ),
        .target(
            name: "NitroUILayout",
            dependencies: [
                "NitroLayout",
                .product(name: "Hermes", package: "nitro-ui-hermes"),
            ],
            path: ".",
            sources: ["Generated/nitroLayout.c", "Sources/NitroUILayout/InstallHermesBindings.cpp"],
            publicHeadersPath: "Sources/NitroUILayout/include",
            cSettings: [
                .define("STATIC_HERMES"),
                .define("NDEBUG", .when(configuration: .release)),
                .headerSearchPath("Generated"),
                // Match the VM layout used by the pinned Hermes Swift package.
                .unsafeFlags([
                    "-I\(hermesDirectory)/Generated/include",
                    "-I\(hermesDirectory)/hermes/include",
                    "-fno-strict-aliasing",
                    "-fno-strict-overflow",
                ]),
            ]
        ),
    ],
    cLanguageStandard: .gnu11,
    cxxLanguageStandard: .cxx20
)
