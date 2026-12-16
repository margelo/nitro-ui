// swift-tools-version: 6.4

import PackageDescription

// Links only the core and networking products, like a notification extension would.
let package = Package(
    name: "NitroUIRuntimeTests",
    platforms: [.iOS(.v16)],
    dependencies: [.package(path: "../../../nitro-ui-runtime")],
    targets: [
        .testTarget(
            name: "JSRuntimeTests",
            dependencies: [
                .product(name: "NitroUIRuntimeCore", package: "nitro-ui-runtime"),
                .product(name: "NitroUIRuntimeNetworking", package: "nitro-ui-runtime"),
            ],
            // Bundled by `scripts/testRuntime.ts` from `tests/core` and `tests/networking`.
            resources: [.copy("Bundles")],
            swiftSettings: [.interoperabilityMode(.Cxx)]
        )
    ],
    cxxLanguageStandard: .cxx20
)
