# Bundler

Development emits JavaScript source and selects React's development build:

```sh
bun packages/bundler/src/build.ts entry.tsx main.js
```

Release selects production dependencies and compiles optimized Hermes bytecode
with the compiler from the pinned `react-nitro-hermes` submodule:

```sh
bun run --cwd packages/react-nitro-hermes build
bun packages/bundler/src/build.ts entry.tsx main.hbc --release
```

Compiler failure fails the build and preserves any previous output. The compiler
must match the engine shipped in the app; regenerate bytecode when updating the
Hermes pin. `bundle:example` produces release bytecode; `bundle:example:dev`
produces source. The example's Xcode build phase bundles directly into the app's
resources and chooses the format from the build configuration.

Run `bun test packages/bundler/tests` for production selection, bytecode output,
and failure handling. After building the benchmark runners described in
`benchmarks/hermes/README.md`, run `python3 benchmarks/hermes/bytecode.py` to
compare production source and bytecode using the same engine and dependencies.
