# Android native revision 1

To add Android to an existing React Nitro app, run `bun run react-nitro init android`. This creates the permanent Gradle project once, prepares package paths and records its adopted revision. Add `"android": "react-nitro android"` to the app's scripts, then build with `bun run android --device <adb-serial>`. The starter already includes both platforms.

For an existing Android project copied from the repository example before CLI support, preserve its Activities, resources, manifest, application ID, signing, variants and dependencies. Compare the installed CLI's `android/project/` template and merge these integration changes:

1. In `settings.gradle`, load `../.nitro/android/paths.properties`, include the CLI's `android/gradle-plugin` build from plugin management, and resolve the `:runtime` project's directory from `runtimeDirectory`. Set `reactNitroConfigDirectory` on projects through `gradle.beforeProject`.
2. Apply `com.margelo.reactnitro` to the app module alongside Android and Kotlin. Remove the old repository-relative bundle tasks; the SDK plugin owns JavaScript, image resources and APK metadata. Keep application settings in the app's own Gradle file.
3. Keep the runtime project dependency and subclass `NitroActivity`, whose default `main.js` asset supports source and Hermes bytecode. Run `react-nitro prepare` after module specs or dependencies change.
4. Build and launch the app, verify its native integrations, then run `react-nitro upgrade --complete --platform android`. Commit the native project and `android/react-nitro.json`. Keep generated `.nitro/`, Gradle output, caches and `local.properties` out of Git.

The CLI resolves package locations through Node during preparation. Gradle and CMake consume those paths directly; Android source trees are not copied into `.nitro/`. Keep app-specific native modules in `Modules/` and their Kotlin implementations under `android/src/main/java/` inside the module.
