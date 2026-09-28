# Hermes FFI example

`src/add.ts` uses `$SHBuiltin.extern_c` to call the C addition function in
`Sources/FFIAdd/FFIAdd.c`. The app calls it through `globalThis.hermesFFI.add`.

From the repository root:

```sh
bun run compile:ffi
bun run bundle:example
```

Build and run the example app in Xcode. It displays `20 + 22 = 42`.

`compile:ffi` checks the TypeScript, builds `shermes` from the existing Hermes pin,
and generates `Sources/HermesFFITest/add.generated.c`. Regenerate this file after
changing `src/add.ts` or the C signature; do not edit generated C manually. Xcode compiles
it, and `JSRuntime.cpp` loads the unit with `evaluateSHUnit` before the app bundle.

The module uses syntax shared by TypeScript and Flow. Hermes compiles it with
`-typed -parse-flow` because the pinned version's `-parse-ts` mode cannot convert
the function-expression return annotation required by `extern_c`.
`src/hermes.d.ts` provides TypeScript declarations only; Hermes reads `add.ts`
directly, preserving the native `c_double` annotations.

The compile script requires Python, CMake, and Ninja. The generated C is checked
in, so normal Xcode builds do not require those tools. Hermes remains unchanged.

For Release builds, use `SWIFT_COMPILATION_MODE=singlefile` and
`SWIFT_OPTIMIZATION_LEVEL=-O` to avoid the existing Swift networking import issue.
