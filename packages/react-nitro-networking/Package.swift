// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroNetworking",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(
            name: "ReactNitroNetworking",
            targets: ["ReactNitroNetworking", "ReactNitroNetworkingSwiftBridge"]
        ),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
        .package(path: "../nitro-modules-swift-bridge"),
    ],
    targets: [
        .target(
            name: "ReactNitroNetworkingCxx",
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
            name: "ReactNitroNetworkingAppleCxx",
            dependencies: ["ReactNitroNetworkingCxx"],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "ReactNitroNetworking",
            dependencies: [
                "ReactNitroNetworkingAppleCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: ".",
            exclude: [
                "node_modules", "src", "README.md",
                "package.json", "nitro.json", "tsconfig.json", "nitrogen/generated/shared",
                "Sources/ReactNitroNetworkingAppleCxx",
                "nitrogen/generated/ios/c++",
                "nitrogen/generated/ios/ReactNitroNetworking-Swift-Cxx-Bridge.cpp",
                "nitrogen/generated/ios/ReactNitroNetworkingAutolinking.cpp",
                "nitrogen/generated/ios/ReactNitroNetworking+autolinking.rb",
            ],
            sources: [
                "Sources/ReactNitroNetworking",
                "nitrogen/generated/ios/swift",
                "nitrogen/generated/ios/ReactNitroNetworkingAutolinking.swift",
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
            ],
            swiftSettings: [
                .enableUpcomingFeature("InternalImportsByDefault"),
                .enableUpcomingFeature("MemberImportVisibility"),
                // Match the relaxed concurrency checking used by the renderer.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
        .target(
            name: "ReactNitroNetworkingSwiftBridge",
            dependencies: [
                "ReactNitroNetworking",
                "ReactNitroNetworkingAppleCxx",
                .product(name: "NitroModulesSwiftBridge", package: "nitro-modules-swift-bridge"),
            ],
            path: "nitrogen/generated/ios",
            sources: [
                "c++",
                "ReactNitroNetworking-Swift-Cxx-Bridge.cpp",
                "ReactNitroNetworkingAutolinking.cpp",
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
