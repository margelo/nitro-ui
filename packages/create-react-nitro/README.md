# Create React Nitro

Create a React Nitro app with a small application template, a permanent iOS project, and upgradable build tools.

```sh
bunx create-react-nitro MyApp
cd MyApp
bun run ios --device <simulator-UDID>
```

Requires an Apple Silicon Mac, Bun 1.4.2 or newer, and Xcode 27. Use `--no-install` to generate files without installing dependencies. The destination must be empty; its name must start with a letter and contain only letters and numbers.

The starter uses `react-nitro-renderer` for components and app registration, and `react-nitro-cli` for native build integration. See [React Nitro CLI](https://www.npmjs.com/package/react-nitro-cli) for app configuration, builds, and upgrades.
