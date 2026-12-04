# Native revision 1: permanent iOS project

For an app created with alpha.7 or earlier, migrate the generated host to a permanent, checked-in `ios/` project. The names below match the current SDK.

1. Preserve any customizations in `.nitro/ios/`. Copy that project's native files to `ios/` if there is no existing permanent project. Use the installed CLI's `ios/` directory as the reference for the changes below. Preserve app-specific settings and code when merging.
2. Replace the old framework Swift package references with a local package reference to `../.nitro/app` and link its `NitroUIApp` product. In `AppDelegate.swift`, import `NitroUIApp` and call `nitroUIRegisterAppModules()` after constructing `JSRuntime`, before evaluating JavaScript. Include this call on the runtime reload path too. The current template does this in `runJavaScript()`.
3. Replace the `App.xcconfig` base configuration with `../.nitro/NitroUI.xcconfig`. Move the old app's bundle identifier, version, build number and signing settings into the native target's build settings. Keep the display name in `Info.plist`. Remove the corresponding fields from `app.json`.
4. Change the JavaScript build phase to `"$NITRO_BUN_BINARY" "$NITRO_CLI_PATH" bundle --root "$NITRO_PROJECT_ROOT" --xcode`. Preserve the generated SVG catalog resource and its `$(DERIVED_FILE_DIR)/NitroUIImages.xcassets` output. Compare the current template for the complete phase and resource reference.
5. The default project and scheme are `ios/NitroUI.xcodeproj` and `NitroUI`. If yours differ, set `ios.project` and `ios.scheme` in `app.json`. Set `ios.target` when the scheme builds more than one application target. The CLI reads the actual native bundle identifier and product path when launching.
6. Remove the obsolete `.nitro/ios` directory and old `App.xcconfig` after preserving their app-specific settings. Apply any later pending migrations before building and recording the revision.

Framework and upstream Nitro sources now use directory links to installed npm packages. Local modules can be created with `bun run nitro-ui module Greeter`. Their code lives in `Modules/Greeter`; `.nitro/native/app-greeter` only supplies a wrapper manifest and source links. Custom module roots can be selected through `app.json.modules`.
