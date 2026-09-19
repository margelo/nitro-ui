# React Nitro Renderer

Install JavaScript dependencies from the repository root with `bun install`.

The JavaScript package exports the native `Application` instance for creating views,
view controllers, and windows and registering the app's root callback:

```ts
import 'react-nitro-runtime'
import { Application } from 'react-nitro-renderer'
```

## Yoga FFI layout example

`calculateFlexLayout(size, children, direction)` uses the generated Yoga FFI to
return native `Frame` values for a fixed-size row or column. It creates a Yoga
tree per calculation and frees it in `finally`, so no native nodes survive the
call. The example app uses the returned frames for its colored views.

```ts
import 'react-nitro-runtime'
import { calculateFlexLayout } from 'react-nitro-renderer'

const frames = calculateFlexLayout(
  { width: 200, height: 60 },
  [{ width: 80, height: 40 }, { width: 120, height: 60 }],
  'row',
)
// [{ x: 0, y: 0, width: 80, height: 40 },
//  { x: 80, y: 0, width: 120, height: 60 }]
```

`react-nitro-runtime` calls the renderer's native `initializeRuntime` function
when creating each Hermes VM. The renderer evaluates `sh_export_yoga` before
application JavaScript runs. The compiled unit installs `globalThis.yoga`.
The renderer uses the generated `api.d.ts` for
its types; its ordinary JavaScript bundle contains no native FFI declarations.

From the repository root, regenerate the bindings and bundle the app:

```sh
bun run build:yoga
bun run bundle:example
```

Then build and run **React Nitro Example** in Xcode. It shows the same three
children in a row and a column, labeled with their Yoga-calculated coordinates.
The `HermesYoga` Swift package compiles the checked-in generated C and upstream
Yoga for the selected device/simulator.

This is an explicit frame calculation example. Automatic layout of the React
tree, text measurement, flex style props, and window resizing remain future work.

## Native renderer

The Swift package exposes the `ReactNitroRenderer` library and depends on the
local `../nitro-modules` package. Add Swift sources under
`Sources/ReactNitroRenderer/` and use `import NitroModulesAppleSwift` to access
Nitro's Swift types. C++ interoperability is enabled for Nitro's C++-backed types.

Generated sources are compiled in dependency order:

- `ReactNitroRendererCxx`: `nitrogen/generated/shared/c++`.
- `ReactNitroRendererAppleCxx`: the generated C++ bridge declarations and the public autolinking header.
- `ReactNitroRenderer`: handwritten Swift (including `HybridExampleObject`), `nitrogen/generated/ios/swift`, and `ReactNitroRendererAutolinking.swift`.
- `ReactNitroRendererSwiftBridge`: `nitrogen/generated/ios/c++`, the generated bridge implementation, and `ReactNitroRendererAutolinking.cpp`.

The `ReactNitroRenderer` product includes both the Swift module and its C++ wrappers.
Generated Swift imports `ReactNitroRendererAppleCxx` explicitly. Keep changes to
generated code in Nitrogen's templates and regenerate with `bun run specs`.

Register the generated constructors before creating HybridObjects from JavaScript:

```cpp
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAutolinking.hpp>

margelo::nitro::renderer::registerHybridObjectConstructors();
```

Build the Swift package from this directory:

```bash
swift build
```

Use Swift 6.4's default Swift Build backend (or Xcode). The C++ wrappers use its
`GENERATED_MODULEMAP_DIR` to include Swift's generated header after the C++ types
it references; importing that header as an isolated Clang module loses those types.

Generate native bindings from the TypeScript specs with `bun run specs`.
