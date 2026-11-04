---
name: react-nitro-native-code
description: Build app-local iOS Nitro modules and native views when a requested app feature needs native functionality missing from the installed framework or existing app modules.
---

Implement missing native capabilities as part of the requested app feature. Inspect the installed framework APIs and existing `Modules/` first, then extend a suitable local module or create one. Use a HybridObject for JavaScript-callable services, and a renderer-native view for a UIKit component that React must mount and update. App lifecycle, signing, capabilities and entitlements belong in the permanent `ios/` project.

## Scaffold and implement

From the app root, run:

```sh
bun run react-nitro module FeatureName
```

The command creates `Modules/FeatureName/`, adds its private workspace package as an app dependency, installs dependencies and generates bindings. It scaffolds a basic Swift HybridObject; native views use this same command, followed by the view adaptations below.

- Define the JavaScript contract in `src/FeatureName.nitro.ts`, with the iOS Swift implementation decorator, a public constructor when JavaScript should construct it, and the generated `#nitro/FeatureName` export. Export the public API through `src/index.ts`.
- Implement the generated Swift spec in `ios/HybridFeatureName.swift`. Inspect the generated signatures after changing the spec. Use native Swift files in this module for implementation helpers.
- Keep `nitro.json` in the `bare` environment and preserve the SDK's pinned `nitro-core` version. The upstream schema requires Android metadata even for iOS-only implementations. Android app generation is separate work.
- Add native dependencies to the module's own `Package.swift` and JavaScript dependencies to its `package.json`. Wrapper manifests are evaluated from `.nitro/native/app-<lowercase-module-name>`; SDK dependencies use sibling paths such as `../nitro-core`.
- Keep authored code in `Modules/` or the configured module root. Preparation owns generated bindings and `.nitro/` wrappers, source links and startup registration. Edit the original module manifest and sources, then run `bun run react-nitro prepare`.

For a service, replace the scaffold's greeting API with the required methods, properties or events, and add a real app caller importing from `app-<lowercase-module-name>`. Keep synchronous calls cheap; use promises for work that needs asynchronous completion. UIKit operations must run on the main thread. Remove native listeners and callbacks when their app-owned lifetime ends.

## Native views

Use the installed SDK's implementations as references. Resolve package locations through Node or Bun package resolution; package directories may be nested or hoisted. The CLI depends on `react-nitro-navigation`, whose `NavigationStack` shows a view implemented outside the renderer package:

- `src/specs/NavigationStack.nitro.ts`: imports the native `View` type from `react-nitro-renderer/hybrids` and declares a spec extending it.
- `Sources/ReactNitroNavigation/HybridNavigationStack.swift`: owns its UIKit view, `YGNode`, `parentReference` and stored hybrid `gestureRecognizers`, with an explicit `AllowedChildrenType`.
- `src/NativeStackHost.ts` and `src/NativeScreenHost.ts`: augment `ViewDefinitionMap` in `react-nitro-renderer` and call `registerView` to produce a typed React component.
- `Package.swift`: includes the `ReactNitroRenderer` product in the shared native dependencies used by the generated C++, Swift and bridge targets.

Adapt those patterns to the local module:

1. Add a matching SDK version of `react-nitro-renderer` to the module's JavaScript dependencies. Add `.package(path: "../react-nitro-renderer")` and `.product(name: "ReactNitroRenderer", package: "react-nitro-renderer")` to its Swift package and shared target dependencies.
2. Extend the native `View` spec from `react-nitro-renderer/hybrids`. The root renderer's `View` export is a React component. Declare the view-specific props, methods and callbacks, then regenerate bindings.
3. Implement the generated Swift view spec and inherited renderer view contract. Own the UIKit view and Yoga node, choose supported children, and preserve shared frame, style and gesture behavior. Supply explicit layout dimensions or intrinsic measurement for the component's content.
4. Define public React props, augment `ViewDefinitionMap` with a unique host name, and use `registerView` with a native factory and prop setters. Include `viewPropsSetters` for shared layout, style and gestures. Export the component and render it in the app.
5. Keep hybrid gesture owners in typed stored state. Break callback cycles and release subscriptions on removal or disposal. Preserve callback reuse when merely detaching a reusable view. Validate the relevant mount, update and unmount behavior.

## Validate

Run `bun run react-nitro prepare` after spec, configuration or dependency changes, then the app's typecheck and iOS build. Use the CLI's pinned Nitrogen dependency through preparation. Swift-only edits compile from the linked source directories.

Exercise the feature in the app: call the service from JavaScript, or mount the custom React component and verify its native content and prop updates. Check event delivery and cleanup when the feature adds callbacks or subscriptions. Preserve app-owned Xcode settings and delegate customizations throughout.
