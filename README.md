# React Nitro

React Nitro builds native apps with React. The current alpha supports iOS 16 or newer on an Apple Silicon Mac with Bun and Xcode 27. The starter includes permanent iOS and Android projects.

- Nitro Core provides JavaScript and native interoperability.
- React renders native UIKit and Android views.
- Hermes runs JavaScript and release bytecode.
- A build-time layout provider calculates layout. Apps use Lynx Starlight by default and can also link Yoga. [Selecting a provider](packages/react-nitro-layout/README.md)
- Rolldown bundles application JavaScript.

## Documentation

Start with [the installation guide](docs/content/docs/installation.mdx) and [your first screen](docs/content/docs/first-screen.mdx). The [guides](docs/content/docs) are written in MDX. To read or edit them with a live preview, run the following from the repository root and open the local URL printed by Next.js.

```sh
cd docs
bun install
bun run dev
```

## Development

Run `git submodule update --init --recursive` and `bun install` before opening the example app in Xcode. Installation prepares native sources from the pinned `nitro-core` npm package and builds the matching Hermes compilers and shared layout bindings. Development requires Bun, CMake, Ninja, Clang, and Xcode 27.

`packages/nitro-core/native` is a source-directory link to the installed dependency and is ignored by Git. The local `Package.swift` supplies this host's build settings.

The root `package.json` defines matching `nitro-core` and `nitrogen` versions in `workspaces.catalog`. Keep both entries on the same exact upstream release. After upgrading, run `bun install` and `bun run specs`. Use `bun run typecheck` to check the libraries and example.

### Android example

Open `apps/React Nitro Example/android` in Android Studio, or build it with:

```sh
cd 'apps/React Nitro Example/android'
./gradlew :app:assembleDebug
```

The host requires JDK 17, SDK 36, NDK 29.0.14206865, CMake 3.22.1, Ninja, Python 3, and Bun.
It builds the pinned Hermes sources and selected layout engine and uses Android's native view
system. Release builds link the React framework into the runtime and compile app code to Hermes bytecode.
See `packages/react-nitro-runtime/README.md` for host and lifecycle details.

## Standalone apps

```sh
bunx create-react-nitro@latest MyApp
cd MyApp
bun run start
```

The starter imports components and `registerApp` from `react-nitro-renderer`. The starter creates a permanent, user-owned `ios/` and `android/` projects. `react-nitro-cli` resolves installed packages and local `Modules/` into source links and build metadata under `.nitro/`. Upgrade both packages with `bun add react-nitro-cli@latest react-nitro-renderer@latest`. See [the CLI guide](packages/react-nitro-cli/README.md).

Release builds compile React and the renderer to native code with Static Hermes. Application components load from Hermes bytecode.

## Alpha releases

All packages use unscoped names and matching `0.0.1-alpha.N` versions. Their upstream Nitro dependency keeps its own pinned version.

When an SDK change requires edits to an existing app's native project, increment the affected platform's version in `packages/react-nitro-cli/native-project.json` and add a versioned guide under `packages/react-nitro-cli/upgrades/`. Update the starter's native template in the same change. Package-only changes keep the native revision unchanged, so app upgrades do not require unnecessary native edits.

After building and verifying the source changes, pack the release:

```sh
bun run release
```

The command creates `.release/*.tgz`, materializes header symlinks, includes native sources and the matching host compilers, and resolves workspace/catalog dependencies to exact published versions. Test these artifacts in a separate app before publishing.

```sh
bun run release --version <next-alpha-version> --publish
```

Publishing requires an npm login as `hannojg`. Packages use the `latest` dist-tag so normal installs and the create command select the current alpha. Already-published versions are immutable; use a new alpha version for changes. Hermes compiler binaries in these releases target macOS on Apple Silicon.

The release command verifies the public registry's package checksums after uploading. npm can accept uploads before making them installable. If a version is still processing, run `bun run release --verify` later to check availability without uploading it again.
