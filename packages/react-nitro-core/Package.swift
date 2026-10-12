// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroCore",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(
            name: "ReactNitroCore",
            targets: ["ReactNitroCore", "ReactNitroCoreSwiftBridge"]
        ),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
        .package(path: "../nitro-modules-swift-bridge"),
    ],
    targets: [
        .target(
            name: "ReactNitroCoreCxx",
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
            name: "ReactNitroCoreAppleCxx",
            dependencies: ["ReactNitroCoreCxx"],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .unsafeFlags(["-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "ReactNitroCore",
            dependencies: [
                "ReactNitroCoreAppleCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            path: ".",
            exclude: [
                "node_modules", "src",
                "package.json", "nitro.json", "nitrogen/generated/shared",
                "Sources/ReactNitroCoreAppleCxx",
                "nitrogen/generated/ios/c++",
                "nitrogen/generated/ios/ReactNitroCore-Swift-Cxx-Bridge.cpp",
                "nitrogen/generated/ios/ReactNitroCoreAutolinking.cpp",
                "nitrogen/generated/ios/ReactNitroCore+autolinking.rb",
            ],
            sources: [
                "Sources/ReactNitroCore",
                "nitrogen/generated/ios/swift",
                "nitrogen/generated/ios/ReactNitroCoreAutolinking.swift",
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
            ],
            swiftSettings: [
                .enableUpcomingFeature("InternalImportsByDefault"),
                .enableUpcomingFeature("MemberImportVisibility"),
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
        .target(
            name: "ReactNitroCoreSwiftBridge",
            dependencies: [
                "ReactNitroCore",
                "ReactNitroCoreAppleCxx",
                .product(name: "NitroModulesSwiftBridge", package: "nitro-modules-swift-bridge"),
            ],
            path: "nitrogen/generated/ios",
            sources: [
                "c++",
                "ReactNitroCore-Swift-Cxx-Bridge.cpp",
                "ReactNitroCoreAutolinking.cpp",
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
