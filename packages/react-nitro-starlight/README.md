# React Nitro Starlight

React Nitro uses Lynx Starlight to lay out its native view tree. The SwiftPM product
`Starlight` and the CMake target of the same name expose the C interface in
`<starlight/Layout.h>`. A Swift or JNI view owns one `SLNodeRef`, creates it with its
layout scale, and installs its frame callback and optional content measurement
callback. The engine's linked tree borrows those nodes.

The renderer changes styles and appends, removes, or inserts children through the
generated `globalThis.starlight` Static Hermes bindings. Once per layout pass it
calls `SLSolve` with the root viewport, then `SLApplyLayout`. For an intrinsic
portal dimension, pass `NaN`. During application a single native tree walk
follows Starlight's dirty paths, acknowledges nodes, and passes changed
pixel-rounded frames directly to the owning platform views. A portal root uses
origin (0, 0). Native view insets come from the same layout result.

The bridge exposes physical edges, point lengths, intrinsic sizes, flex
properties, and Starlight's relative and absolute positioning. React Nitro
resolves layout shorthands and edge precedence before calling the native
setters. View clipping is a native view property.

## Build the Static Hermes bindings

From the repository root, run

```sh
bun install
bun run --cwd packages/react-nitro-starlight build
```

The build compiles the vendored engine and C API using CMake, selects functions
from `ffi.config.ts`, and generates TypeScript declarations and the optimized
`Generated/starlight.c` unit with the workspace's pinned Static Hermes compiler.
The generated files are checked in. The `ReactNitroStarlight` SwiftPM product
compiles that unit and exports the runtime initializer. Android builds the same
source through CMake.

The native sources and their licenses are in `Starlight/`. [Upstream source and revision](Starlight/README.md)
