# Package structure

Read the owning package's `package.json`, `Package.swift`, and nearby source before moving code. This repository forks Nitro Modules; upstream layouts and commands may differ.

| Path | Responsibility |
| --- | --- |
| `packages/nitrogen` | TypeScript spec parsing and generation of C++, Swift, and Kotlin bindings; module dependency collection and autolinking. |
| `packages/nitro-modules/src` | TypeScript-facing Nitro Modules APIs. |
| `packages/nitro-modules` | Generic Nitro runtime: HybridObjects, JSI conversion, callbacks, promises, native ownership, and Swift-facing base APIs. |
| `packages/nitro-modules-swift-bridge` | Shared runtime C++ converters that consume exported Swift types. This separate package avoids a dependency cycle with the base runtime. |
| `packages/react-nitro-core` | App globals such as timers, logging, performance, and animation-frame scheduling, implemented on top of Nitro Modules. |
| `packages/react-nitro-networking` | Networking HybridObjects and their generated bindings. |
| `packages/react-nitro-renderer` | React rendering, native views, and their generated bindings. |
| `packages/react-nitro-runtime` | App runtime integration that connects Hermes and the framework packages. |
| `packages/react-nitro-hermes` | Hermes/JSI integration, vendored engine sources, and generated build inputs. |
| `packages/react-nitro-yoga` | Yoga and its bindings. |
| `packages/react-nitro-ffigen` | FFI binding generation used by Yoga. |
| `packages/bundler` | JavaScript build and development tooling. |
| `apps/React Nitro Example` | Example app and Xcode project for integration checks. |

## Native dependency direction

`packages/nitro-modules/Sources/README.md` describes the base targets:

```text
NitroModulesAppleSwift -> NitroModulesAppleCxx -> NitroModulesCxx
NitroModulesAppleSwift -> NitroModulesCxx
NitroModulesSwiftBridge -> NitroModules (including its Swift target)
```

Shared C++ runtime code belongs in `NitroModulesCxx`. Apple C++ helpers that Swift imports belong in `NitroModulesAppleCxx`. Swift implementations belong in `NitroModulesAppleSwift`. Shared runtime C++ that needs Swift definitions belongs in the separate bridge; module-specific generated converters belong in their own module's SwiftBridge target. Do not make a base target depend on the runtime bridge.

App packages such as `react-nitro-core` separate shared generated C++, Apple C++ helpers, Swift implementations, and the C++ bridge that consumes those Swift implementations. Preserve this direction when changing manifests or generated includes. See the Swift/C++ skill for declaration completeness and umbrella ordering.

## Generated module layout

- Specs normally live in a module's `src/specs`, with configuration in `nitro.json`.
- `nitrogen/generated/shared/c++` holds the shared native API.
- `nitrogen/generated/ios/swift` holds generated Swift APIs and bridge types.
- `nitrogen/generated/ios/c++` holds Apple C++ adapters, converters, and the private
  Swift umbrella plus public C++ bridge header. Autolinking and some bridge `.cpp`
  files also live at the `ios` root; inspect the emitter before moving them.
- A module's `Package.swift` connects its shared C++, Apple C++, Swift, and
  SwiftBridge targets. Check `publicHeadersPath`, `sources`, `exclude`, module maps,
  and handwritten umbrella headers when changing generated paths.
- `packages/react-nitro-core/Package.swift` and its
  `Sources/ReactNitroCoreAppleCxx/include/ReactNitroCoreAppleCxx/ReactNitroCoreAppleCxx.h`
  provide a concrete example of that wiring.

An include-directory prefix, a Swift target name, a product name, and a Nitro
module's configuration are different identifiers. Do not infer package or build
dependencies from a header path. Native dependency generation for SwiftPM,
Gradle, or CMake needs the relevant module metadata and an explicit task scope.

## Generated files

Package specs and `nitro.json` feed Nitrogen. Tracked outputs under `packages/*/nitrogen/generated/` are build inputs; edit the generator or spec, regenerate the affected packages, and review the output. `packages/nitrogen/lib/` is ignored compiler output and must not be edited as source.

Hermes `Generated/` and `Modules/` are also checked-in build inputs, according to `.gitignore`; they are not disposable caches. Keep unrelated engine regeneration out of a Nitrogen change.

The root Bun scripts aggregate package scripts. `bun run build` can build Hermes tooling and Yoga bindings as well as TypeScript. Use the affected package's script when a workspace-wide build would add no useful evidence.

Vendored Hermes and Yoga code have their own conventions. Keep unrelated vendored edits out of runtime and generator PRs.
