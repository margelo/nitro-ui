// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroRenderer",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(
            name: "ReactNitroRenderer",
            targets: ["ReactNitroRenderer", "ReactNitroRendererSwiftBridge"]
        ),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
        .package(path: "../nitro-modules-swift-bridge"),
        .package(path: "../react-nitro-yoga"),
    ],
    targets: [
        .target(
            name: "ReactNitroRendererCxx",
            dependencies: [
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: "nitrogen/generated/shared/c++",
            publicHeadersPath: ".",
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "ReactNitroRendererAppleCxx",
            dependencies: [
                "ReactNitroRendererCxx",
                .product(name: "Yoga", package: "react-nitro-yoga"),
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "ReactNitroRenderer",
            dependencies: [
                "ReactNitroRendererAppleCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: ".",
            exclude: [
                "node_modules", "src", "README.md",
                "package.json", "nitro.json", "nitrogen/generated/shared",
                "Sources/ReactNitroRendererAppleCxx",
                "nitrogen/generated/ios/c++",
                "nitrogen/generated/ios/ReactNitroRenderer-Swift-Cxx-Bridge.cpp",
                "nitrogen/generated/ios/ReactNitroRendererAutolinking.cpp",
                "nitrogen/generated/ios/ReactNitroRenderer+autolinking.rb",
            ],
            sources: [
                "Sources/ReactNitroRenderer",
                "nitrogen/generated/ios/swift",
                "nitrogen/generated/ios/ReactNitroRendererAutolinking.swift",
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
            ],
            swiftSettings: [
                .enableUpcomingFeature("InternalImportsByDefault"),
                .enableUpcomingFeature("MemberImportVisibility"),
                // JS calls UIKit synchronously on the UI thread; relax checking for now.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
        .target(
            name: "ReactNitroRendererSwiftBridge",
            dependencies: [
                "ReactNitroRenderer",
                "ReactNitroRendererAppleCxx",
                .product(name: "NitroModulesSwiftBridge", package: "nitro-modules-swift-bridge"),
            ],
            path: "nitrogen/generated/ios",
            sources: [
                "c++",
                "ReactNitroRenderer-Swift-Cxx-Bridge.cpp",
                "ReactNitroRendererAutolinking.cpp",
            ],
            publicHeadersPath: "c++",
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-Wno-nullability-extension"]),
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
