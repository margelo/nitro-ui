# SimdUTF for Swift

A standalone SwiftPM package exposing four allocation-free Unicode operations as
C functions. Swift can `import SimdUTF` without enabling C++ interoperability or
importing simdutf's C++ headers.

The `simdutf` submodule is pinned to upstream
[v9.2.1](https://github.com/simdutf/simdutf/releases/tag/v9.2.1), commit
`dc3f7a8fa291f2ce793c7b0ddd458f4e67542f14`. Upstream source is unchanged and available
under either its [Apache 2.0](simdutf/LICENSE-APACHE) or [MIT](simdutf/LICENSE-MIT)
license.

`SimdUTFImplementation.cpp` compiles upstream's `src/simdutf.cpp` entry point.
`Package.swift` enables UTF-8 and UTF-16 only; keep its feature definitions in sync
with the upstream API when updating. The public `SimdUTFBridge.h` documents capacities,
validity requirements, and pointer lifetimes. Functions use native-endian UTF-16
and preserve embedded nulls. Conversion to UTF-8 and UTF-16 repair replace
unpaired surrogates with U+FFFD.

From the repository root:

```sh
git submodule update --init packages/simdutf-swift/simdutf
xcrun swift build --package-path packages/simdutf-swift -c release
```

Consumer compiler settings affect throughput. Xcode's Swift 6.4 build tool uses
`-Os` for release C++ by default. Command-line consumers can compare
`xcrun swift build -c release -Xcxx -O3`; the package leaves optimization flags to
the application's build configuration.

To update, fetch and check out a tagged upstream release inside `simdutf`, review
its API and feature flags, rerun package and consumer checks, then record the new
submodule commit and update this README. Avoid tracking upstream's moving branch.

The package has no Nitro or Hermes dependency. It can move to its own repository
with these SwiftPM files and the pinned submodule. Register the submodule at
`simdutf` in that repository's `.gitmodules`, then replace Nitro's local package
dependency with the new repository URL and a tagged version.
