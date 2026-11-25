# Enable Static Hermes for the iOS framework

New apps can enable `ios.staticFramework` in `app.json` and build for Release. For an existing Xcode project, apply the following changes to the app target before enabling the option. The installed template at `node_modules/react-nitro-cli/ios/ReactNitro.xcodeproj/project.pbxproj` contains the corresponding file reference and build settings.

1. In the **Bundle JavaScript** phase, add `$(DERIVED_FILE_DIR)/ReactNitroFramework.c` to **Output Files**. Keep the existing asset catalog output. The phase runs `react-nitro bundle --xcode` before **Compile Sources**.
2. Add a `PBXFileReference` for `ReactNitroFramework.c` with `sourceTree = DERIVED_FILE_DIR` and `lastKnownFileType = sourcecode.c.c`. Add it to the app target's **Compile Sources**. Copy the full `COMPILER_FLAGS` value from the template's `ReactNitroFramework.c in Sources` build file. These per-file flags configure the Static Hermes ABI and the Hermes and React Nitro header paths.
3. Set `"staticFramework": true` in the `ios` object of `app.json`. Run `bun run react-nitro prepare`, then build and launch the app for Release.

Xcode generates the C file in its build directory. Commit the Xcode project and `app.json`.
