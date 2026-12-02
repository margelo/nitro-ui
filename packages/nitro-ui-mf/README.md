# nitro-ui-mf

Module Federation for NitroUI. A host app loads separately built bundles, called remotes, at runtime. Remotes use the host's React, renderer and other shared packages instead of their own copies, so their components render in the host's React tree.

The plugin is configured like Re.Pack's `ModuleFederationPluginV2`, and loading uses [`@module-federation/runtime`](https://module-federation.io/guide/basic/runtime/runtime-api): `loadRemote`, `registerRemotes` and the runtime plugins work as they do elsewhere.

This is an early version:

- Remotes load only in development builds. The host downloads a remote's JavaScript and evaluates it. Release builds will need signed Hermes bytecode from a native cache.
- Remotes have no hot reload. Rebuild the remote and reload the host.
- Remotes can't add native code. They can use the native modules the host ships. Images and fonts in remotes aren't supported yet.
- A remote can't load other remotes yet.

## Host

Add the plugin to the app's `app.json`:

```json
{
  "plugins": [
    ["nitro-ui-mf/plugin", {
      "name": "host",
      "remotes": { "mini": "mini@http://localhost:8082/mini.[platform].js" },
      "shared": ["nitro-ui-navigation"]
    }]
  ]
}
```

`[platform]` in a remote's URL becomes `ios` or `android`, for remotes from `app.json` and from `registerRemotes`. `remotes` is optional when the app registers remotes at runtime. On a simulator, `http://localhost` reaches your computer. An Android emulator needs `adb reverse tcp:<port> tcp:<port>` for that.

The host always shares `nitro-ui-renderer`, `nitro-ui-renderer/hybrids`, `nitro-ui-core`, `react`, `react/jsx-runtime`, `react/jsx-dev-runtime` and `react/compiler-runtime`. List any other package that remotes use and that keeps state, such as `nitro-ui-navigation`, `nitro-ui-glass`, `nitro-networking` or `@react-navigation/core`. The host bundles each shared package in full, because it can't know which exports remotes use.

Import a remote listed in `app.json` with `import()`, for example with `React.lazy`. A static `import` of a remote module is a build error, because remote modules load asynchronously.

```tsx
const Greeting = lazy(() => import('mini/Greeting'))

<Suspense fallback={<Loading />}>
  <Greeting />
</Suspense>
```

Declare the module's type yourself, such as in `src/remotes.d.ts`:

```ts
declare module 'mini/Greeting' {
  import type { ComponentType } from 'react'

  const Greeting: ComponentType
  export default Greeting
}
```

Register remotes that the app only knows at runtime, such as from a server config:

```ts
import { loadRemote, preloadRemote, registerRemotes } from 'nitro-ui-mf'

registerRemotes([{ name: 'mini', entry: url }], { force: true })
await preloadRemote([{ nameOrAlias: 'mini' }])
const exports = await loadRemote<{ default: ComponentType }>('mini/Greeting')
```

`preloadRemote` downloads a remote's bundle without running it. Import it from `nitro-ui-mf`: the one in `@module-federation/runtime` only preloads in browsers. With `force`, `registerRemotes` replaces a remote for later loads. Screens that already show the old version keep it. A remote can't have the host's name.

The example app's **Remote module** screen loads a remote named `example` from `http://localhost:8082/example.<platform>.js`.

## Remote

A remote is a NitroUI project whose `app.json` exposes modules:

```json
{
  "name": "Mini",
  "plugins": [
    ["nitro-ui-mf/plugin", {
      "name": "mini",
      "exposes": { "./Greeting": "./src/Greeting.tsx" },
      "shared": ["nitro-ui-navigation"]
    }]
  ]
}
```

With `exposes`, the build becomes a Module Federation container named `mini` instead of the app from `entry`. An exposed module runs the first time a host requests it. Build a bundle for each platform and serve the files over HTTP:

```sh
nitro-ui bundle --platform ios --output dist/mini.ios.js
nitro-ui bundle --platform android --output dist/mini.android.js
```

The remote's shared list must be part of its host's. Imports of shared packages read the host's copies, and `nitro-ui-runtime` becomes an empty module because the host has already set up the runtime. The build warns when the remote bundles its own copy of another module from a shared package.

The host checks that a remote is a nitro-ui-mf container of the same build type, development or production. When a remote module first runs, it checks that the host shares each package at the version the remote was built with.
