// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroRuntime",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "ReactNitroRuntime", targets: ["ReactNitroRuntime"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-yoga"),
        .package(path: "../react-nitro-hermes"),
        .package(path: "../nitro-core"),
        .package(path: "../react-nitro-core"),
        .package(path: "../react-nitro-networking"),
        .package(path: "../react-nitro-renderer"),
        .package(path: "../react-nitro-navigation"),
        .package(path: "../react-nitro-markdown"),
    ],
    targets: [
        .target(
            name: "ReactNitroRuntimeCxx",
            dependencies: [
                .product(name: "ReactNitroYoga", package: "react-nitro-yoga"),
                .product(name: "Hermes", package: "react-nitro-hermes"),
                .product(name: "NitroModules", package: "nitro-core"),
                .product(name: "ReactNitroCore", package: "react-nitro-core"),
                .product(name: "ReactNitroNetworking", package: "react-nitro-networking"),
                .product(name: "ReactNitroRenderer", package: "react-nitro-renderer"),
                .product(name: "ReactNitroNavigation", package: "react-nitro-navigation"),
                .product(name: "ReactNitroMarkdown", package: "react-nitro-markdown"),
            ],
            cxxSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
                .disableWarning("nullability-extension"),
            ]
        ),
        .target(
            name: "ReactNitroRuntime",
            dependencies: [
                "ReactNitroRuntimeCxx",
                .product(name: "NitroModules", package: "nitro-core"),
            ],
            cxxSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ],
            swiftSettings: [
                .enableUpcomingFeature("InternalImportsByDefault"),
                .enableUpcomingFeature("MemberImportVisibility"),
                .interoperabilityMode(.Cxx),
                .unsafeFlags(["-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
