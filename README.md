# NitroUI

NitroUI builds native apps with React. Build iOS apps on Apple Silicon with Bun and Xcode 27, and Android apps on Apple Silicon or x86-64 Linux. The starter includes permanent iOS and Android projects.

- Nitro Core provides JavaScript and native interoperability.
- React renders native UIKit and Android views.
- Hermes runs JavaScript and release bytecode.
- A build-time layout provider calculates layout. Apps use Lynx Starlight by default and can also link Yoga. [Selecting a provider](packages/nitro-ui-layout/README.md)
- Rolldown bundles application JavaScript.

## Quick start

Run these commands to create a new NitroUI app and start its dev server.

```sh
bunx create-nitro-ui@latest MyApp
cd MyApp
bun run start
```

Press `i` to build and open the app on iOS, or `a` for Android.

## Documentation

Migrating an existing React Native or Expo app? Start with the [React Native migration skill](packages/nitro-ui-cli/skills/nitro-ui-migrate-react-native/SKILL.md). Generated NitroUI apps include it in their agent instructions.

Start with [the installation guide](docs/content/docs/installation.mdx) and [your first screen](docs/content/docs/first-screen.mdx). The [guides](docs/content/docs) are written in MDX. To read or edit them with a live preview, run the following from the repository root and open the local URL printed by Next.js.

```sh
cd docs
bun install
bun run dev
```

## Development

Run `git submodule update --init --recursive` and `bun install` before opening the example app in Xcode. Installation prepares native sources from the pinned `nitro-core` npm package and builds the matching Hermes compilers and shared layout bindings. Development requires Bun, CMake, Ninja, and Clang. Building for iOS also requires Xcode 27.

`packages/nitro-core/native` is a source-directory link to the installed dependency and is ignored by Git. The local `Package.swift` supplies this host's build settings.

The root `package.json` defines matching `nitro-core` and `nitrogen` versions in `workspaces.catalog`. Keep both entries on the same exact upstream release. After upgrading, run `bun install` and `bun run specs`. Use `bun run typecheck` to check the libraries and example.

### Android example

Open `apps/example/android` in Android Studio, or build it with:

```sh
cd 'apps/example/android'
./gradlew :app:assembleDebug
```

The host requires JDK 17, SDK 36, NDK 29.0.14206865, CMake 3.22.1, Ninja, Python 3, and Bun.
It builds the pinned Hermes sources and selected layout engine and uses Android's native view
system. Release builds link the React framework into the runtime and compile app code to Hermes bytecode.
See `packages/nitro-ui-runtime/README.md` for host and lifecycle details.

### Sharing files between CI jobs

The Hetzner x64 runners can share builds, logs, and other files through a private S3-compatible bucket on the Coolify management server. The AWS CLI is installed on both runners. Use the repository variables `CI_S3_ENDPOINT_URL` and `CI_S3_BUCKET`, the region `garage`, and the repository secrets `CI_S3_ACCESS_KEY_ID` and `CI_S3_SECRET_ACCESS_KEY`. The endpoint is local to each runner and connects to the storage server over SSH.

Store short-lived files under `runs/<run-id>/<run-attempt>/<artifact-name>/`. Objects under `runs/` expire after one day. Pass the upload URI to downstream jobs as a job output so a retried consumer reads the files from the successful producer. See the [example app workflow](.github/workflows/app.yml).

## Standalone apps

The starter imports components and `registerApp` from `nitro-ui-renderer`. The starter creates a permanent, user-owned `ios/` and `android/` projects. `nitro-ui-cli` resolves installed packages and local `Modules/` into source links and build metadata under `.nitro/`. Upgrade both packages with `bun add nitro-ui-cli@latest nitro-ui-renderer@latest`. See [the CLI guide](packages/nitro-ui-cli/README.md).

Release builds compile React and the renderer to native code with Static Hermes. Application components load from Hermes bytecode.

## SDK releases

The SDK packages use unscoped names and a shared version in `X.Y.Z` or `X.Y.Z-alpha.N` format. Their upstream Nitro dependency keeps its own pinned version.

When an SDK change requires edits to an existing app's native project, increment the affected platform's version in `packages/nitro-ui-cli/native-project.json` and add a versioned guide under `packages/nitro-ui-cli/upgrades/`. Update the starter's native template in the same change. Package-only changes keep the native revision unchanged, so app upgrades do not require unnecessary native edits.

The host compilers ship in `nitro-hermes-linux-x64` and `nitro-hermes-darwin-arm64`.
Their versions are derived from the Hermes submodule commit and compiler build recipe. The SDK pins both
as optional dependencies so the package manager installs the pair of executables for the build machine.

After a Hermes update lands on `main`, the **Linux Hermes compilers** workflow builds the Linux package on
the CX23 and submits it with `npm stage publish`. The stage-only `HERMES_LINUX_NPM_TOKEN` is restricted to
the runner's IPv4 address. Assign the `hermes-npm-stage` runner label only after its outbound IPv4
is on that token's allowlist. Android builds use their own runner label. A retry skips versions already staged or published. A maintainer reviews the
exact version in npm's **Staged Packages** tab and approves it with 2FA. [npm staged publishing](https://docs.npmjs.com/staged-publishing/)

On an Apple Silicon Mac, `bun run release --publish` checks that the approved Linux version is publicly
installable, publishes the matching Mac package if needed, then publishes the SDK. Ordinary SDK releases
reuse the existing compiler versions.

Prepare the next release on the Mac:

```sh
bun run release --version <version>
```

The command updates the package versions and lockfile, then creates `.release/*.tgz` with native sources, materialized headers and exact dependency versions, including the host compiler packages. Test the archives in a separate app and land the version bump on `main`.

The GitHub release groups Conventional Commits since the previous release tag by change type, with a bold area label for each commit scope. It omits `chore` commits. Commits marked with `!` or a `BREAKING CHANGE:` footer appear under breaking changes. For release-specific upgrade instructions, include `scripts/release-notes/<version>.md` in the version bump. Fetch the tags to preview the notes locally.

```sh
git fetch origin --tags
bun run release --notes
```

From a clean checkout of the landed release commit, publish with an npm login as `hannojg` and a GitHub CLI login with release access.

```sh
bun run release --publish
```

The command publishes all packages under npm's `latest` dist-tag, verifies the public checksums, then tags the commit and creates the GitHub release. Stable versions become the latest GitHub release. Alpha versions are marked as prereleases.

npm can accept uploads before making them installable. The publish command waits for every package to become public, checking pending versions every 30 seconds, then proceeds to GitHub. Use `bun run release --verify` for a single availability and checksum check.
