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
        // Pin the String APIs until simdutf-swift publishes a release containing them.
        .package(
            url: "https://github.com/margelo/simdutf-swift.git",
            revision: "538c3ec1f9df423631216b8357ee5c4a46a62f88",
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
                .unsafeFlags(["-Wall", "-Wextra", "-Wpedantic", "-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "NitroModulesAppleCxx",
            dependencies: ["NitroModulesCxx"],
            cxxSettings: [
                .unsafeFlags(["-Wall", "-Wextra", "-Wpedantic", "-Wno-nullability-extension"]),
            ]
        ),
        .target(
            name: "NitroModulesAppleSwift",
            dependencies: [
                "NitroModulesCxx",
                "NitroModulesAppleCxx",
                .product(name: "SimdUTF", package: "simdutf-swift"),
            ],
            swiftSettings: [
                // Temporarily relax concurrency checking while migrating Promise to Swift 6.
                .swiftLanguageMode(.v5),
                .unsafeFlags(["-strict-concurrency=minimal"]),
                .enableUpcomingFeature("ApproachableConcurrency"),
                .interoperabilityMode(.Cxx),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
