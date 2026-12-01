# Native revision 2 for NitroUI

## Dependencies and scripts

1. Switch to the new package names. Networking, MMKV, FFI generation, and Hermes use `nitro-networking`, `nitro-mmkv`, `nitro-ffigen`, and `nitro-hermes`. Other `react-nitro-*` packages use the `nitro-ui-*` prefix. Install the same SDK version across the app and its local modules.
2. Update imports, scripts, and any `app.json` layout provider to use the new names. Run the installed CLI with `bun run nitro-ui`.

## iOS

1. In the Xcode project, link the `NitroUIApp` product from the existing local package at `../.nitro/app`. Use `../.nitro/NitroUI.xcconfig` as the base configuration. Update the build phase output paths and references to `NitroUIFramework.c` and `NitroUIImages.xcassets`. Use the installed CLI's `ios/NitroUI.xcodeproj` as a reference.
2. Update framework imports and delegate superclass names to use the `NitroUI` prefix. Call `nitroUIRegisterAppModules()` when setting up each JavaScript runtime. If the app declares the SDK's Bonjour service in its Info.plist, use `_nitroui._tcp`.
3. If you keep your existing Xcode project or scheme name, set `ios.project` and `ios.scheme` in `app.json`. The current defaults are `ios/NitroUI.xcodeproj` and `NitroUI`.

## Android

1. Apply `com.margelo.nitroui` in the app's Gradle plugins block. In `settings.gradle.kts`, set the `nitroUIConfigDirectory` extra property. Update any SDK-specific Gradle property names to the `nitroUI` prefix.
2. Update framework imports such as `com.margelo.nitroui.runtime.NitroActivity`. For local modules that register an Android activity initializer, use the `nitroUI.android.activityInitializer` field in their package manifest. Rename any module-side CMake integration file to `android/nitro-ui.cmake` and use the `NitroUI` and `NITRO_UI_` prefixes for SDK targets and variables there.

## Verify the upgrade

Keep the app's bundle identifier, application ID, and signing settings. Run `bun run nitro-ui prepare --clean` and build and launch each affected platform. Once a platform works, run `bun run nitro-ui upgrade --complete --platform <ios|android>`. Commit the new `nitro-ui.json` revision file with the native edits and remove the previous `react-nitro.json` file.
