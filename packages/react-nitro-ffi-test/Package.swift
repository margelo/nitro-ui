// swift-tools-version: 6.4

import Foundation
import PackageDescription

let manifestURL = URL(fileURLWithPath: #filePath)
let packageURL = manifestURL.deletingLastPathComponent()
let packagesURL = packageURL.deletingLastPathComponent()
let hermesURL = packagesURL.appendingPathComponent("react-nitro-hermes")
let hermesDirectory = hermesURL.path

let package = Package(
    name: "ReactNitroFFITest",
    platforms: [.iOS(.v15), .macOS(.v12)],
    products: [
        .library(name: "HermesFFITest", targets: ["HermesFFITest"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
    ],
    targets: [
        .target(name: "FFIAdd"),
        .target(
            name: "HermesFFITest",
            dependencies: [
                "FFIAdd",
                .product(name: "Hermes", package: "react-nitro-hermes"),
            ],
            cSettings: [
                .define("STATIC_HERMES"),
                .define("NDEBUG", .when(configuration: .release)),
                // Generated C must use the same VM layout as our Hermes package.
                .unsafeFlags([
                    "-I\(hermesDirectory)/Generated/include",
                    "-I\(hermesDirectory)/hermes/include",
                    "-fno-strict-aliasing",
                    "-fno-strict-overflow",
                ]),
            ]
        ),
    ],
    // Hermes's native runtime headers use GNU inline assembly.
    cLanguageStandard: .gnu11
)
