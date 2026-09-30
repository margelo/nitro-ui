// swift-tools-version: 5.9

import PackageDescription

let package = Package(
    name: "SimdUTF",
    products: [
        .library(name: "SimdUTF", targets: ["SimdUTF"]),
    ],
    targets: [
        .target(
            name: "SimdUTF",
            cxxSettings: [
                .headerSearchPath("../../simdutf/include"),
                .headerSearchPath("../../simdutf/src"),
                .define("SIMDUTF_FEATURE_UTF8", to: "1"),
                .define("SIMDUTF_FEATURE_UTF16", to: "1"),
                .define("SIMDUTF_FEATURE_ASCII", to: "0"),
                .define("SIMDUTF_FEATURE_UTF32", to: "0"),
                .define("SIMDUTF_FEATURE_LATIN1", to: "0"),
                .define("SIMDUTF_FEATURE_BASE64", to: "0"),
                .define("SIMDUTF_FEATURE_DETECT_ENCODING", to: "0"),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx17
)
