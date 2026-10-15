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
                .define("NDEBUG", .when(configuration: .release)),
                // Hermes creates UTF-16 strings directly without JSI's eval-based fallback.
                .define("NITRO_JSI_HAS_FAST_UTF16", to: "true"),
                .enableWarning("all"),
                .enableWarning("extra"),
                .enableWarning("pedantic"),
                .disableWarning("nullability-extension"),
                // Include C++ types before the generated Swift header.
                .unsafeFlags(["-I${GENERATED_MODULEMAP_DIR}", "-fno-modules"]),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
