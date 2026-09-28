// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroRuntime",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "ReactNitroRuntime", targets: ["ReactNitroRuntime"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-hermes"),
        .package(path: "../react-nitro-ffi-test"),
        .package(path: "../nitro-modules"),
        .package(path: "../react-nitro-core"),
        .package(path: "../react-nitro-networking"),
        .package(path: "../react-nitro-renderer"),
    ],
    targets: [
        .target(
            name: "ReactNitroRuntimeCxx",
            dependencies: [
                .product(name: "Hermes", package: "react-nitro-hermes"),
                .product(name: "HermesFFITest", package: "react-nitro-ffi-test"),
                .product(name: "NitroModules", package: "nitro-modules"),
                .product(name: "ReactNitroCore", package: "react-nitro-core"),
                .product(name: "ReactNitroNetworking", package: "react-nitro-networking"),
                .product(name: "ReactNitroRenderer", package: "react-nitro-renderer"),
            ],
            cxxSettings: [.unsafeFlags(["-Wno-nullability-extension"])]
        ),
        .target(
            name: "ReactNitroRuntime",
            dependencies: [
                "ReactNitroRuntimeCxx",
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            swiftSettings: [
                .interoperabilityMode(.Cxx),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
