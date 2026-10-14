// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroModules",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(
            name: "NitroModules",
            targets: [
                "NitroModulesCxx",
                "NitroModulesAppleCxx",
                "NitroModulesAppleSwift",
            ]
        ),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
        .package(
            url: "https://github.com/margelo/simdutf-swift.git",
            from: "1.0.1",
            traits: ["UTF8", "UTF16", "ASCII"]
        ),
    ],
    targets: [
        .target(
            name: "NitroModulesCxx",
            dependencies: [
                .product(name: "HermesJSI", package: "react-nitro-hermes"),
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .enableWarning("all"),
                .enableWarning("extra"),
                .enableWarning("pedantic"),
                .disableWarning("nullability-extension"),
            ]
        ),
        .target(
            name: "NitroModulesAppleCxx",
            dependencies: ["NitroModulesCxx"],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
                .enableWarning("all"),
                .enableWarning("extra"),
                .enableWarning("pedantic"),
                .disableWarning("nullability-extension"),
            ]
        ),
        .target(
            name: "NitroModulesAppleSwift",
            dependencies: [
                "NitroModulesCxx",
                "NitroModulesAppleCxx",
                .product(name: "SimdUTF", package: "simdutf-swift"),
            ],
            cxxSettings: [
                .define("NDEBUG", .when(configuration: .release)),
            ],
            swiftSettings: [
                .enableUpcomingFeature("InternalImportsByDefault"),
                .enableUpcomingFeature("MemberImportVisibility"),
                // Temporarily relax concurrency checking while migrating Promise to Swift 6.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .enableUpcomingFeature("ApproachableConcurrency"),
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
