// swift-tools-version: 6.4

import PackageDescription

// Headers for the prebuilt Hermes libraries in nitro-hermes-apple. `nitro-ui prepare` uses this manifest
// when they are installed. Stubs/Hermes/Stub.c asks the linker for the Debug or Release library, so it always
// matches the configuration the headers are built for. The app's NitroUI.xcconfig adds the library folder
// for the SDK it builds for.
// TODO: Remove the stub once Xcode ships a fix for https://github.com/swiftlang/swift-build/issues/2033.
let package = Package(
    name: "NitroUIHermes",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "Hermes", targets: ["Hermes"]),
        .library(name: "HermesJSI", targets: ["HermesJSI"]),
    ],
    targets: [
        .target(
            name: "Hermes",
            dependencies: [.target(name: "HermesJSI")],
            path: ".",
            sources: ["Stubs/Hermes/Stub.c"],
            publicHeadersPath: "Modules/Hermes",
            cSettings: [.define("NITRO_HERMES_DEBUG", .when(configuration: .debug))],
            linkerSettings: [
                .linkedFramework("Foundation"),
                .linkedFramework("CoreFoundation"),
                .linkedLibrary("c++"),
            ]
        ),
        .target(
            name: "HermesJSI",
            path: ".",
            // TODO: Remove this source-discovery exclusion after SwiftPM releases
            // a fix for https://github.com/swiftlang/swift-package-manager/issues/10767.
            exclude: ["Modules/HermesJSI"],
            sources: ["Stubs/HermesJSI/Stub.c"],
            publicHeadersPath: "Modules/HermesJSI"
        ),
    ],
    cLanguageStandard: .gnu11,
    cxxLanguageStandard: .cxx17
)
