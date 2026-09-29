// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "NitroModulesSwiftBridge",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "NitroModulesSwiftBridge", targets: ["NitroModulesSwiftBridge"]),
    ],
    dependencies: [
        .package(path: "../nitro-modules"),
    ],
    targets: [
        .target(
            name: "NitroModulesSwiftBridge",
            dependencies: [
                .product(name: "NitroModules", package: "nitro-modules"),
            ],
            cxxSettings: [
                .unsafeFlags(["-Wall", "-Wextra", "-Wpedantic", "-Wno-nullability-extension"]),
                // Include C++ types before the generated Swift header.
                .unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
