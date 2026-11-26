// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroLayoutYoga",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "NitroLayoutProvider", targets: ["NitroLayoutYoga"]),
    ],
    dependencies: [
        .package(path: "../react-nitro-layout"),
    ],
    targets: [
        .target(
            name: "NitroLayoutYoga",
            dependencies: [
                .product(name: "NitroLayout", package: "react-nitro-layout"),
            ],
            path: ".",
            sources: ["Sources", "yoga/yoga"],
            publicHeadersPath: "include",
            cxxSettings: [.headerSearchPath("yoga")]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
