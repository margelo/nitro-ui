# React Nitro CLI

Prepare, build, and run React Nitro apps. This package owns the native host and build integration. Application components and `registerApp` come from `react-nitro-renderer`. This alpha requires an Apple Silicon Mac, Bun 1.4.2 or newer, and Xcode 27. Apps target iOS 16 or newer.

```sh
bunx create-react-nitro MyApp
cd MyApp
bun run ios --device <simulator-UDID>
```

Use `xcrun simctl list devices booted` to find a running simulator. You can also open `.nitro/ios/ReactNitro.xcodeproj` in Xcode, select a simulator, and run the app.

## App files

- `src/App.tsx` contains your UI.
- `src/index.tsx` imports `registerApp` from the renderer and calls `registerApp(App)`. The renderer owns runtime and window setup.
- `app.json` defines the app name and bundle identifier. Optional fields are `displayName`, `entry`, `version`, `buildNumber`, and `developmentTeam`.
- `tsconfig.json` extends this package's application configuration.

The native host, Swift packages, Xcode settings, and bundle build phase are generated under `.nitro/`. That directory is disposable and should stay out of version control. Configure the app through `app.json`; changes made inside `.nitro/` are overwritten.

## Upgrade

```sh
bun add react-nitro-cli@latest react-nitro-renderer@latest
```

Update the CLI and renderer together. The app's `postinstall` runs `react-nitro prepare`, which refreshes the generated native integration while preserving your app files. All framework packages use matching exact versions, including the pinned upstream `nitro-core` dependency used for both JavaScript and native code. There are no source symlinks to maintain.

After editing `app.json`, run `bun run react-nitro prepare`, or run `bun run ios` to prepare and build together. To recreate native sources from scratch, use `bun run react-nitro prepare --clean`.

## Builds

```sh
bun run ios --build-only
bun run ios --build-only --release
bun run ios --device <simulator-UDID> --release
bun run typecheck
```

Debug builds bundle JavaScript source. Release builds compile it to bytecode with the matching, included Hermes compiler. Building an app does not require CMake, Ninja, Nitrogen, or FFI generation. Xcode compiles the shipped native sources, and SwiftPM resolves the SimdUTF dependency.

Xcode builds generate a native asset catalog for SVG imports. For manual bundles, pass `--asset-catalog <directory>`.

This alpha loads the bundled JavaScript file. It does not provide Fast Refresh or Android support yet.

Import components, rendering functions, and `registerApp` from `react-nitro-renderer`. Import navigation from `react-nitro-navigation`. The CLI has no application API exports.
