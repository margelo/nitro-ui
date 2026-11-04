---
name: react-nitro-upgrade
description: Apply pending React Nitro native project migrations after upgrading the framework packages in an app repository.
---

Run `bun run react-nitro upgrade --json` from the app root. This is read-only. It reports the installed SDK, the adopted native revision, and absolute paths to pending migration guides.

When the status is `pending`, read the returned guides in revision order and apply their changes to the existing native project. `ios/` and `Modules/` belong to the app. Preserve custom delegates, signing, capabilities, targets and native implementations. Use the installed CLI's `ios/` template as a reference for targeted changes; never replace an existing native project with the template.

Run `bun run react-nitro prepare`, the app's typecheck, and an iOS build. Exercise affected native behavior when a migration changes startup or module registration. After the required changes pass validation, run `bun run react-nitro upgrade --complete`. Commit `ios/react-nitro.json` with the native changes. If validation cannot finish, leave the migration pending and explain what remains.

An SDK version change alone does not require native edits when the native revision is already current. Preparation refreshes the generated package graph in `.nitro/`; do not edit its manifests, links or registration code.
