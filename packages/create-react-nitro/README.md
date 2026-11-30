# Create React Nitro

Create a React Nitro app with a small application template, permanent iOS and Android projects, and upgradable build tools.

```sh
bunx create-react-nitro MyApp
cd MyApp
bun run start
```

Press `i` or `a` in the dev server to build and open the app on iOS or Android. Press `shift+i` or `shift+a` to open the last build without building.

Install Bun on an Apple Silicon Mac or an x86-64 Linux host. Linux supports Android builds. iOS builds use Xcode 27; Android builds use JDK 17, Android SDK 36, NDK 29.0.14206865 and CMake 3.22.1. Use `--no-install` to generate files without installing dependencies. The destination must be empty; its name must start with a letter and contain only letters and numbers.

The starter uses `react-nitro-renderer` for components and app registration, and `react-nitro-cli` for native build integration. See [React Nitro CLI](https://www.npmjs.com/package/react-nitro-cli) for app configuration, builds, and upgrades.

The starter's `react-nitro` agent skill points to the package README index in the installed CLI. Each SDK release includes every published workspace package with a `README.md` in the index, including optional packages.
