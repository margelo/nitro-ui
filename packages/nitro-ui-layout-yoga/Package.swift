// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroLayoutYoga",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "NitroLayoutProvider", targets: ["NitroLayoutYoga"]),
    ],
    dependencies: [
        .package(path: "../nitro-ui-layout"),
    ],
    targets: [
        .target(
            name: "NitroLayoutYoga",
            dependencies: [
                .product(name: "NitroLayout", package: "nitro-ui-layout"),
            ],
            path: ".",
            sources: ["Sources", "yoga/yoga"],
            publicHeadersPath: "include",
            cxxSettings: [
                .headerSearchPath("yoga"),
                .unsafeFlags(["-O2"], .when(configuration: .debug)),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
