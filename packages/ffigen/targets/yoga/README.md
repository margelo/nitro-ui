# Yoga target

Yoga's native source lives in the `upstream` Git submodule, pinned to
`9d159f2d3d8dbc777e1f82c20b94e369c113d608`. `ffi.config.ts` selects the 14 functions
currently supported by this target. Add functions there as the target grows;
unsupported signatures are reported by the generator.

The config also specifies `upstream/yoga` as the CMake source directory and
`yogacore` as the native target. The shared builder at `../../src/build.ts`
handles generation, type checking, native compilation, and the Hermes unit.

From the repository root:

```sh
git submodule update --init --recursive
bun run build:yoga
```

If the Hermes compiler has not been built yet, first run
`bun run build:shermes` from the repository root. The target needs Bun, Clang, CMake, and
Ninja. The current native build targets the macOS host.
Compiler builds are explicit: rerun `build:shermes` after changing the Hermes pin
or compiler build settings. `build:yoga` fails if the compiler is missing.

The build produces `Generated/` with TypeScript bindings, public types,
enum adapters, and `yoga.c`, an exported Static Hermes unit. It also produces
`.build/yoga/libyogacore.a`. Compile the generated C against the matching Hermes
headers and link Yoga; load the unit with `evaluateSHUnit(sh_export_yoga)` before
using `globalThis.yoga`. Include `api.d.ts` in the application TypeScript project.
`native.d.ts` contains only Yoga's native global declaration and references the
shared Hermes types from `react-nitro-ffigen/hermes`.

The generated sources are checked in so Xcode does not need Bun or CMake during
an app build. Regenerate them with `bun run build:yoga`; do not edit them by hand.
`Package.swift` exposes `HermesYoga`, compiling the generated unit and the Yoga
submodule for the selected Apple platform. Every Hermes runtime loads that unit
in its constructor, before application JavaScript runs.
