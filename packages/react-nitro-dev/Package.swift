// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroDev",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "ReactNitroDev",
            targets: ["ReactNitroDev", "ReactNitroDevSwiftBridge"]
        ),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
        .package(path: "../react-nitro-runtime"),
    ],
    targets: [
        .target(
            name: "ReactNitroDevCxx",
            dependencies: [
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: "nitrogen/generated/shared/c++",
            publicHeadersPath: "."
        ),
        .target(
            name: "ReactNitroDevAppleCxx",
            dependencies: ["ReactNitroDevCxx"]
        ),
        .target(
            name: "ReactNitroDev",
            dependencies: [
                "ReactNitroDevAppleCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
                .product(name: "ReactNitroRuntime", package: "react-nitro-runtime"),
            ],
            path: ".",
            exclude: [
                "node_modules", "src",
                "package.json", "nitro.json", "tsconfig.json", "nitrogen/generated/shared",
                "Sources/ReactNitroDevAppleCxx",
                "nitrogen/generated/ios/c++",
                "nitrogen/generated/ios/ReactNitroDev-Swift-Cxx-Bridge.cpp",
                "nitrogen/generated/ios/ReactNitroDevAutolinking.cpp",
                "nitrogen/generated/ios/ReactNitroDev+autolinking.rb",
            ],
            sources: [
                "Sources/ReactNitroDev",
                "nitrogen/generated/ios/swift",
                "nitrogen/generated/ios/ReactNitroDevAutolinking.swift",
            ],
            swiftSettings: [
                // JS calls UIKit synchronously on the UI thread.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .interoperabilityMode(.Cxx),
            ]
        ),
        .target(
            name: "ReactNitroDevSwiftBridge",
            dependencies: ["ReactNitroDev", "ReactNitroDevAppleCxx"],
            path: "nitrogen/generated/ios",
            sources: [
                "c++",
                "ReactNitroDev-Swift-Cxx-Bridge.cpp",
                "ReactNitroDevAutolinking.cpp",
            ],
            publicHeadersPath: "c++",
            cxxSettings: [
                .headerSearchPath("."),
                .headerSearchPath("c++"),
                // Include Swift's header textually after the C++ template declarations.
                // Swift Build and Xcode provide the generated header directory.
                .unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
