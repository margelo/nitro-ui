// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "ReactNitroYoga",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "Yoga", targets: ["YogaCore"]),
    ],
    targets: [
        .target(
            name: "YogaCore",
            path: "yoga",
            sources: ["yoga"],
            publicHeadersPath: ".",
            cxxSettings: [.headerSearchPath(".")]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
