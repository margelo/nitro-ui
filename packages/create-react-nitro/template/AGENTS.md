# React Nitro app

Before working on this app, run `bun run react-nitro upgrade --json` to check whether an SDK upgrade needs native project changes. When migrations are pending, read the skill and guides returned by that command. Apply them within the user's requested scope, or report the pending work. Do not mark migrations complete until their native changes have been validated.

`ios/` is a permanent, user-owned Xcode project. Native app settings and delegate customizations belong there. Local Nitro modules live in `Modules/`, with their specs, Swift implementations and Swift package manifests. `.nitro/` contains disposable build metadata and links to those sources. Run `bun run react-nitro prepare` after changing module configuration or specs; do not edit generated files in `.nitro/`.

When a requested feature needs native functionality missing from the installed framework, use [react-nitro-native-code](.agents/skills/react-nitro-native-code/SKILL.md) to create or extend an app-local module or native view. The CLI scaffolds modules with `bun run react-nitro module FeatureName`.
