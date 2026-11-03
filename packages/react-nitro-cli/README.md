# React Nitro CLI

Prepare, build, and run React Nitro apps. Application components and `registerApp` come from `react-nitro-renderer`. This alpha requires an Apple Silicon Mac, Bun 1.4.2 or newer, and Xcode 27. Apps target iOS 16 or newer.

```sh
bunx create-react-nitro@latest MyApp
cd MyApp
bun run ios --device <simulator-UDID>
```

Use `xcrun simctl list devices booted` to find a running simulator. You can also open `ios/ReactNitro.xcodeproj` in Xcode, select a simulator, and run the app after installing dependencies.

## App files

- `src/App.tsx` contains your UI. `src/index.tsx` calls `registerApp(App)`.
- `ios/` is your permanent Xcode project. Check it into Git. Edit delegates, signing, capabilities, bundle identifiers, versions and targets here. Ordinary app-native Swift code can live alongside `AppDelegate.swift`.
- `Modules/` contains local Nitro modules with TypeScript specs and Swift implementations.
- `app.json` selects the JavaScript entry and optional module locations or native build target.
- `tsconfig.json` extends this package's application configuration.

The CLI creates the initial iOS project once through the starter. Preparation never rewrites `ios/` or your module implementations. `.nitro/` contains disposable build settings, Swift package wrapper manifests, registration glue and directory links. Keep it out of version control.

Node package resolution locates the framework's exact npm dependencies, including the pinned upstream `nitro-core`. Each wrapper links its source directories to the installed package and supplies a regular `Package.swift` so SwiftPM can resolve sibling dependencies. There are no mirrored native source trees. Unchanged links and manifests stay in place across preparation, including while Xcode is open.

## Local native modules

Generated apps include a `react-nitro-native-code` agent skill for adding native capabilities and custom views. It routes agents to the [instructions shipped with the CLI](skills/react-nitro-native-code/SKILL.md), including how to adapt a module scaffold into a renderer-native view.

```sh
bun run react-nitro module Greeter
```

This creates a private workspace package in `Modules/Greeter` and installs it as an app dependency:

- `src/Greeter.nitro.ts` declares the JavaScript API and Swift implementation.
- `ios/HybridGreeter.swift` implements it.
- `Package.swift` owns its native targets and dependencies.
- `nitro.json` configures Nitrogen. The scaffold uses only an iOS implementation; Android fields are required metadata in the upstream config schema.

Use it from your app:

```ts
import { Greeter } from 'app-greeter'

const greeter = new Greeter()
const message = greeter.getMessage()
```

`bun install` and `bun run ios` prepare the app. After changing specs or module configuration, run `bun run react-nitro prepare` before building directly in Xcode. The CLI runs the pinned Nitrogen generator when inputs change, links the module's source directories, and generates startup registration. Swift edits compile directly from the module folder. Generated bindings stay in the module's ignored `nitrogen/generated/` directory.

Module manifests are evaluated from `.nitro/native/app-<module-name>`. Their source paths are relative to the module root; SDK dependencies use sibling paths such as `../nitro-core`. Keep native sources and resources inside directories, as in the scaffold. Other local module dependencies can reference the sibling wrapper name. To use a different location, such as `ios/Modules/Greeter`, move the package, update the app's workspace pattern, and set `modules` in `app.json`. Keep module Swift sources outside the app target's synchronized source folder to avoid compiling them twice.

```json
{
  "name": "MyApp",
  "entry": "src/index.tsx",
  "modules": ["ios/Modules/*"],
  "ios": {
    "project": "ios/MyApp.xcodeproj",
    "scheme": "MyApp",
    "target": "MyApp"
  }
}
```

All fields except `name` are optional. The defaults are `src/index.tsx`, `Modules/*`, `ios/ReactNitro.xcodeproj` and scheme `ReactNitro`. Set `ios.target` when the scheme builds multiple apps. Launching uses the native target's actual product path and bundle identifier.

## Upgrade

```sh
bun add react-nitro-cli@latest react-nitro-renderer@latest
bun run react-nitro upgrade
```

Update the CLI and renderer together. Postinstall refreshes the package graph and reports pending native migrations. It never replaces the native project. The committed `ios/react-nitro.json` records the adopted native revision; a package version change needs native edits only when that revision changes.

The starter includes project instructions and a `react-nitro-upgrade` agent skill. Agents that read them check `react-nitro upgrade --json` and follow versioned guides shipped with the installed SDK. This check happens when the agent works on the project, not as a background notification. Apply the native changes, validate the app, then run `bun run react-nitro upgrade --complete` and commit the updated revision record. You can follow the same guides manually.

Apps created before alpha.8 need the [permanent iOS project migration](upgrades/1-permanent-ios.md).

## Builds

```sh
bun run ios --build-only
bun run ios --device <simulator-UDID> --release
bun run typecheck
bun run react-nitro prepare --clean
```

Debug builds bundle JavaScript source. Release builds compile bytecode with the included matching Hermes compiler. Xcode compiles native sources, and SwiftPM resolves SimdUTF. App builds need no CMake, Ninja or framework FFI generation. Local module bindings use the Nitrogen dependency included with the CLI.

`prepare --clean` regenerates module bindings and clears build output while preserving the native project and stable package links. Xcode builds generate a native asset catalog for image imports. For manual bundles, pass `--asset-catalog <directory>` for iOS or `--android-assets-dir <directory>` for Android image resource packaging.

This alpha loads bundled JavaScript. It does not provide Fast Refresh or Android app generation yet. Import navigation from `react-nitro-navigation`; the CLI exports build tools only.
