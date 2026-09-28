// swift-tools-version: 6.4

import Foundation
import PackageDescription

let manifestURL = URL(fileURLWithPath: #filePath)
let packageURL = manifestURL.deletingLastPathComponent()
let hermesURL = packageURL.appendingPathComponent("../../../react-nitro-hermes")
let hermesDirectory = hermesURL.path

let package = Package(
    name: "HermesYoga",
    platforms: [.iOS(.v15), .macOS(.v12)],
    products: [
        .library(name: "HermesYoga", targets: ["HermesYoga"]),
    ],
    dependencies: [
        .package(path: "upstream"),
        .package(path: "../../../react-nitro-hermes"),
    ],
    targets: [
        .target(
            name: "HermesYoga",
            dependencies: [
                .product(name: "yoga", package: "upstream"),
                .product(name: "Hermes", package: "react-nitro-hermes"),
            ],
            path: ".",
            sources: ["Generated/yoga.c"],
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
    cLanguageStandard: .gnu11
)
