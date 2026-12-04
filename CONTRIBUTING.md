# Contributing

## How it fits together

Nitro Core handles calls between JavaScript and native code. React renders native UIKit and Android views, Hermes runs the JavaScript, and Rolldown bundles it. Layout comes from a provider chosen at build time: Lynx Starlight by default, or Yoga ([selecting a provider](packages/nitro-ui-layout/README.md)).

## Setup

You need Bun, CMake, Ninja and Clang, plus Xcode 27 for iOS.

```sh
git submodule update --init --recursive
bun install
```

Install prepares native sources from the pinned `nitro-core` npm package and builds the matching Hermes compilers and shared layout bindings. After that you can open the example app in Xcode.

`packages/nitro-core/native` links to the installed dependency and is ignored by Git. The local `Package.swift` supplies this host's build settings.

`workspaces.catalog` in the root `package.json` pins `nitro-core` and `nitrogen`. Keep both on the same exact upstream release. After an upgrade, run `bun install` and `bun run specs`.

Run `bun run typecheck` from the root to check the packages, example app, starter template, tests, and repository scripts. For type checking alone, `bun install --frozen-lockfile --ignore-scripts` installs the dependencies without building native code.

## Android example

Open `apps/example/android` in Android Studio, or:

```sh
cd 'apps/example/android'
./gradlew :app:assembleDebug
```

This needs JDK 17, SDK 36, NDK 29.0.14206865, CMake 3.22.1, Ninja, Python 3 and Bun. Release builds link the React framework into the runtime and compile app code to Hermes bytecode. Host and lifecycle details are in [the runtime README](packages/nitro-ui-runtime/README.md).

## Web example

The browser host needs the layout engine compiled to WebAssembly. Build it once, then start the example and press `w`.

```sh
bun run --cwd packages/nitro-ui-layout-yoga build:web
bun run packages/nitro-ui-cli/src/cli.ts start --root apps/example
```

`build:web` needs a `clang++` that targets `wasm32-wasip1` and a WASI sysroot with libc++. The simplest option on any OS is a [wasi-sdk](https://github.com/WebAssembly/wasi-sdk/releases) release: extract it, then set `WASM_CXX` to its `bin/clang++` and `WASI_SYSROOT` to its `share/wasi-sysroot`. CI does the same with `.github/scripts/install-wasi-sdk.ts`. On macOS you can instead run `brew install llvm lld wasi-libc wasi-runtimes` and set `WASM_CXX="$(brew --prefix llvm)/bin/clang++"`, since Apple's clang can't target WebAssembly. `scripts/release.ts` builds the web engines too, so packing needs the same toolchain.

The web implementations are in each package's `web/` directory, and `nitro-ui-web` hosts them. The `Web` workflow bundles the example for the web and checks that it renders in headless Chrome.

## Docs site

The [guides](docs/content/docs) are MDX. To preview them:

```sh
cd docs
bun install
bun run dev
```

Run `bun run typecheck` in `docs/` to generate route types and check the site.

## Apps and the CLI

The starter imports components and `registerApp` from `nitro-ui-renderer`, and generates `ios/` and `android/` projects that the app owns from then on. `nitro-ui-cli` turns installed packages and local `Modules/` into source links and build metadata under `.nitro/`. Apps upgrade with `bun add nitro-ui-cli@latest nitro-ui-renderer@latest` ([CLI guide](packages/nitro-ui-cli/README.md)).

Release builds compile React and the renderer to native code with Static Hermes. App components load from Hermes bytecode.

## Sharing files between CI jobs

When a change needs Android functional tests, the example app workflow uploads the debug APK and its metadata as a GitHub Actions artifact for one day. The ADC job downloads it by ID, so retrying the tests uses the APK from the successful build. Fork pull requests and Dependabot runs skip ADC because it requires the `ADC_API_KEY` secret.

## Releases

The SDK packages have unscoped names and share one version, `X.Y.Z` or `X.Y.Z-alpha.N`. The upstream Nitro dependency keeps its own pinned version.

If an SDK change means existing apps have to edit their native projects, bump that platform's version in `packages/nitro-ui-cli/native-project.json`, add a versioned guide under `packages/nitro-ui-cli/upgrades/`, and update the starter's native template in the same change. Package-only changes leave the native revision alone, so app upgrades don't ask for native edits they don't need.

### Hermes compilers

The host compilers ship as `nitro-hermes-linux-x64`, `nitro-hermes-windows64` and `nitro-hermes-darwin-arm64`. Their versions come from the Hermes submodule commit and the compiler build recipe. The SDK lists all three as optional dependencies, so the package manager installs the one for the build machine.

When a Hermes update lands on `main`, the Linux and Windows Hermes compilers workflows build their packages on GitHub-hosted runners and submit them with `npm stage publish`. They authenticate with npm trusted publishing (OIDC), so there is no npm token in the repository. Each package's settings on npmjs.com name its workflow as a trusted publisher: `margelo/nitro-ui` with `hermes-linux.yml` for `nitro-hermes-linux-x64`, and with `hermes-windows.yml` for `nitro-hermes-windows64` ([trusted publishing](https://docs.npmjs.com/trusted-publishers)). Retries skip versions that are already published. Trusted publishing can't list staged versions, so a retry for a version that is still waiting fails and asks for its approval. A maintainer checks the exact version in npm's Staged Packages tab and approves it with 2FA ([npm staged publishing](https://docs.npmjs.com/staged-publishing/)).

On an Apple Silicon Mac, `bun run release --publish` checks that the approved Linux and Windows versions are publicly installable, publishes the matching Mac package if needed, and then publishes the SDK. Ordinary SDK releases reuse the existing compiler versions.

### Cutting a release

Prepare it on the Mac:

```sh
bun run release --version <version>
```

This updates the package versions and lockfile and writes `.release/*.tgz` with native sources, materialized headers and exact dependency versions, including the host compiler packages. Test the archives in a separate app, then land the version bump on `main`.

The GitHub release groups Conventional Commits since the last release tag by type, with a bold area label for each commit scope. `chore` commits are left out. Commits marked with `!` or a `BREAKING CHANGE:` footer go under breaking changes. For upgrade notes specific to a release, add `scripts/release-notes/<version>.md` in the version bump. To preview the notes:

```sh
git fetch origin --tags
bun run release --notes
```

Publish from a clean checkout of the landed release commit, logged in to npm as `hannojg` and to the GitHub CLI with release access:

```sh
bun run release --publish
```

This publishes every package under npm's `latest` dist-tag, verifies the public checksums, then tags the commit and creates the GitHub release. Stable versions become the latest GitHub release and alphas are marked as prereleases.

npm can accept an upload before it is installable, so the command checks pending versions every 30 seconds until all of them are public before moving on to GitHub. `bun run release --verify` runs a single availability and checksum check.
