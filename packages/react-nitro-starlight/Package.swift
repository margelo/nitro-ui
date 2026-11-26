// swift-tools-version: 6.4

import Foundation
import PackageDescription

let manifestURL = URL(fileURLWithPath: #filePath)
let packageURL = manifestURL.deletingLastPathComponent()
let hermesURL = packageURL.appendingPathComponent("../react-nitro-hermes")
let hermesDirectory = hermesURL.path

let package = Package(
    name: "ReactNitroStarlight",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "Starlight", targets: ["Starlight"]),
        .library(name: "ReactNitroStarlight", targets: ["ReactNitroStarlight"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
    ],
    targets: [
        .target(
            name: "Starlight",
            path: ".",
            sources: ["Starlight"],
            publicHeadersPath: "Starlight/include",
            cSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .headerSearchPath("Starlight"),
            ]
        ),
        .target(
            name: "ReactNitroStarlight",
            dependencies: [
                "Starlight",
                .product(name: "Hermes", package: "react-nitro-hermes"),
            ],
            path: ".",
            sources: ["Generated/starlight.c", "Sources/ReactNitroStarlight/InstallHermesBindings.cpp"],
            publicHeadersPath: "include",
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
