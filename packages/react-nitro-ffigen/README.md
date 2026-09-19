# Static Hermes FFI generator

A small Bun/TypeScript generator for selected functions in public C headers.
Clang parses the header with the library's include paths, defines, and target
flags. The generator emits TypeScript native bindings and public declarations.
No Python, CastXML, or runtime FFI dependency is needed by the generator.

V1 supports C scalar values, typedefs, named enums whose constants fit `int32_t`,
and opaque pointers to structs/unions. Struct values, buffers, callbacks,
variadics, and other unsupported selections fail generation with the function
and type that need support. Only explicitly selected functions are generated.

## Generate bindings

Call `generateBindings` from Bun. Paths in `clangArgs` are relative to the working
directory passed as its second argument:

```ts
import { generateBindings } from "react-nitro-ffigen";
import type { BindingOptions } from "react-nitro-ffigen";

const options = {
  name: "layout",
  header: "yoga/Yoga.h",
  clangArgs: ["-I", "/absolute/path/to/yoga"],
  functions: [
    "YGNodeNew",
    "YGNodeStyleSetWidth",
    "YGNodeLayoutGetWidth",
    "YGNodeFreeRecursive",
  ],
} satisfies BindingOptions;

const files = await generateBindings(options, import.meta.dir);
```

The returned file map contains:

| File                       | Purpose                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `native.ts`                | Compile with Static Hermes; installs `globalThis.layout`       |
| `native.d.ts`              | Target-specific global declaration for checking `native.ts`    |
| `api.d.ts`                 | Exported application types, including distinct pointer types    |
| `ffigen_layout_adapters.h` | C adapters that normalize enum parameters/results to `int32_t` |

Shared Hermes declarations (`c_ptr`, the C scalar types, and `$SHBuiltin`) live
once in `react-nitro-ffigen/hermes`. Generated `native.d.ts` files import those
types automatically. The project containing generated bindings must have
`react-nitro-ffigen` installed; targets do not copy or maintain Hermes types.

Scalar and pointer calls use the original C prototypes through their public
header. Enum adapters let the C compiler handle the actual enum ABI, including
short enums, without assuming that all enums are C `int`. Constants come from
Clang's evaluated AST, including declarations produced by macros. Typedef chains
are resolved; mutable pointers can be used as const pointers, but not vice versa.
Different struct/union handles are incompatible in the public TypeScript API.
Boolean wrappers convert between JS booleans and Hermes' numeric `c_bool`.

Generation completes before any output files are written. A missing function,
unsupported selected type, or Clang failure does not silently omit a binding.
`generateBindings(options, cwd)` returns the
four files as a `Record<string, string>` without writing them. The required `cwd`
sets Clang's working directory for relative paths; the generator leaves the
parent process's working directory unchanged.

Import public types from the generated `api.d.ts` module:

```ts
import type { YGNodeRef } from "./generated/api";

const node: YGNodeRef = globalThis.layout.YGNodeNew();
globalThis.layout.YGNodeFreeRecursive(node);
```

The type import also supplies the declaration for the runtime global. It does not
load the compiled library; native initialization must evaluate the Hermes unit
before application code runs. Public C types are module exports and require no
global type namespace or triple-slash reference.

## Native C adapters

An adapter is a generated C wrapper that exposes a signature Hermes can call
and invokes the original library function using its declared C types. Adapter
implementations live in `src/adapters/`; they use the resolved binding descriptions
in `src/binding-types.ts`, while `src/clang-ast-types.ts` describes Clang's input AST.

The [enum adapter](src/adapters/enum.ts) handles functions with enum parameters
or return values. Hermes can represent the numeric values, but mapping every C
enum directly to `c_int` would assume its underlying integer type. Compiler flags
such as `-fshort-enums` can change that type. Instead, the generated wrapper uses
`int32_t` at the Hermes boundary (`c_i32` in the binding) and casts to/from the
original enum. For example:

```c
static inline void ffigen_yoga_YGNodeStyleSetFlexDirection(
    YGNodeRef node, int32_t direction) {
  YGNodeStyleSetFlexDirection(node, (YGFlexDirection)direction);
}
```

The C compiler handles the enum's actual calling convention. Compile the adapter
with the same target and enum-related flags as the library. Generation rejects
enum constants outside the signed 32-bit range so the adapter can preserve them.

Future APIs may need other adapters, such as for structs passed or returned by
value. Those require a concrete design for how JS supplies or reads the fields
and how native storage is managed. Struct values currently remain unsupported;
opaque struct pointers already work. Add a separate adapter when an API requires
it, using the enum module as the first concrete implementation.

## Checks

```sh
bun run --cwd packages/react-nitro-ffigen typecheck
bun run --cwd packages/react-nitro-ffigen test
```

Check individual generated files using the repository's shared TypeScript settings:

```sh
bun packages/react-nitro-ffigen/src/tsc.ts generated/native.ts
```

The check extends `config/tsconfig.json`, selects the supplied files, and disables
emission and composite builds. Check native bindings and application consumers
separately because they declare different types for the same runtime globals.

Tests check public pointer/const/enum types, compile multiple targets using the
shared Hermes declarations, execute C enum adapters under `-fshort-enums`, and
verify that unsupported APIs and Clang errors are reported.

Compile generated native.ts with Static Hermes using the typed Flow parser;
ambient declarations stay in the separate .d.ts files. Compile the resulting C
with matching Hermes and library headers, then link it into the native app.

Pointers are opaque and ownership remains explicit. JS numbers cannot preserve
all 64-bit integers. Enum types accept their declared values; arbitrary bitmask
combinations need an API-specific policy.

## Build native targets

The root `bun install` builds the pinned host compiler through
`react-nitro-hermes`'s `build` script. To rebuild only the compiler, run:

```sh
bun run --cwd packages/react-nitro-hermes build
```

The shared builder accepts a target configuration extending BindingConfig with
its native CMake source directory and target name:

```ts
native: {
  sourceDir: "path/to/native/source",
  target: "library",
},
```

Run a configured target from the repository root:

```sh
bun packages/react-nitro-ffigen/src/build.ts path/to/ffi.config.ts
```

This configures and compiles the native library, generates and typechecks its
TypeScript bindings, and uses shermes to emit an exported C unit. Compile and
link that generated C in the application platform build.

Target builds require an existing shermes compiler and fail if it is missing.
Rerun the Hermes package build after changing the Hermes pin or compiler build settings.
The build needs Bun, Clang, CMake, and Ninja.
