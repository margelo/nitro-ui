# besen.js

darf ich?

didjer?

## Vision

React Nitro is a framework to build native mobile apps (iOS + Android) using JS and React.
Here's the tech stack:

- [Nitro Core](https://github.com/margelo/nitro/tree/main/packages/nitro-core) bridges JS and native (C++, Swift, Kotlin)
- React/JSX is used for rendering
- Hermes is used as a JS engine and exposes APIs via JSI
- Layout Engine is not yet confirmed (perhaps Yoga? C++ or JS?)
- JS bundler should be fast, support hot-module-reloading, emit a single JS file (because Hermes/JSI does not support modules)
- All core libraries (nitro-camera, nitro-video, nitro-image, ...) should be opinionated high-quality enterprise-grade libraries built and maintained by us

## Development

Run `bun install` before opening the example app in Xcode. It installs the pinned
`nitro-core` package and builds Hermes and Yoga. `packages/nitro-core/native` is a
relative symlink to the installed native sources; the local Swift package contains
only the host build settings.

The root `package.json` defines the shared `nitro-core` and `nitrogen` versions in
`workspaces.catalog`. Packages use `catalog:` to reference those versions. Keep
both catalog entries on the same exact release. After upgrading them, run
`bun install` and `bun run specs` to update the native dependency and bindings.
Use `bun run typecheck` to check all packages and the example app.
