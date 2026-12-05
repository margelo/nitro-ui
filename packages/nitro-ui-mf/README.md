# nitro-ui-mf

Module Federation for NitroUI. A host app loads separately built bundles, called remotes, at runtime. Remotes use the host's React, renderer and other shared packages instead of their own copies, so their components render in the host's React tree.

The plugin is configured like Re.Pack's `ModuleFederationPluginV2`, and loading uses [`@module-federation/runtime`](https://module-federation.io/guide/basic/runtime/runtime-api): `loadRemote`, `registerRemotes` and the runtime plugins work as they do elsewhere. Remote bundles are signed in Re.Pack's format.

Current limits:

- Remotes can't add native code. They can use the native modules the host ships.
- Remotes can't include SVG images, because neither platform renders SVG data at runtime. App builds compile SVGs into native resources instead. [#985](https://github.com/margelo/nitro-ui/issues/985) tracks rendering them at runtime.

## Host

Add nitro-ui-mf to the app's `dependencies`, not `devDependencies`: the nitro-ui CLI only links its native module from there. Then add the plugin to the [bundler plugins](https://nitro-ui.com/docs/bundler-plugins) in `app.json`:

```json
{
  "bundler": {
    "plugins": [
      ["nitro-ui-mf/plugin", {
        "name": "host",
        "remotes": { "mini": "mini@https://example.com/mini/[platform]/mf-manifest.json" },
        "shared": ["nitro-ui-navigation"],
        "signing": { "publicKey": "mf-public.pem" }
      }]
    ]
  }
}
```

A remote's URL is its `mf-manifest.json`, as in Re.Pack, or its bundle, such as `https://example.com/mini.[platform].js`. With a manifest, the host loads the bundle that the manifest lists, from the manifest's directory. `[platform]` in a remote's URL becomes `ios` or `android`, for remotes from `app.json` and from `registerRemotes`. `remotes` is optional when the app registers remotes at runtime. On a simulator, `http://localhost` reaches your computer. An Android emulator needs `adb reverse tcp:<port> tcp:<port>` for that.

The host always shares `nitro-ui-renderer`, `nitro-ui-renderer/hybrids`, `nitro-ui-core`, `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `react/compiler-runtime` and `nitro-ui-mf`. List the other packages that the host shares with remotes, such as `nitro-ui-navigation`, `nitro-ui-glass`, `nitro-networking` or `@react-navigation/core`. The host bundles each shared package in full, because it can't know which exports remotes use. `shared` also takes packages with settings, as in Module Federation, such as `{ "nitro-ui-navigation": { "requiredVersion": "^0.3.0" } }` or `{ "nitro-ui-navigation": "^0.3.0" }`.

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

`preloadRemote` loads and checks a remote's bundle without running it, and skips a remote that already runs. Import it from `nitro-ui-mf`: the one in `@module-federation/runtime` only preloads in browsers. With `force`, `registerRemotes` replaces a remote for later loads. Screens that already show the old version keep it. A remote can't have the host's name.

The example app's **Remote module** screen loads a remote named `example` from `http://localhost:8082/<platform>/mf-manifest.json`. `apps/example-remote` is that remote: serve it with `bun run --cwd apps/example-remote start`.

### Runtime plugins

List [Module Federation runtime plugins](https://module-federation.io/plugin/dev/) in `runtimePlugins`, as in Re.Pack. An entry is a module, or a module and its options. Paths start at the app's root:

```json
"runtimePlugins": ["./src/retryPlugin.ts", ["./src/fallbackPlugin.tsx", { "message": "Unavailable" }]]
```

The module's default export receives the options and returns the plugin. The host registers the plugins when it starts, after nitro-ui-mf's own plugin, so they can replace its results. This one shows a message in place of a remote module that fails to load:

```tsx
import type { ModuleFederationRuntimePlugin } from 'nitro-ui-mf'
import { Text } from 'nitro-ui-renderer'

export default function fallbackPlugin(options: { message: string }): ModuleFederationRuntimePlugin {
  return {
    name: 'fallback',
    errorLoadRemote(args) {
      if (args.lifecycle !== 'onLoad') {
        return undefined
      }

      return { default: () => <Text>{options.message}</Text> }
    },
  }
}
```

Check `lifecycle` in `errorLoadRemote`: nitro-ui-mf recovers a manifest that fails to download from the cache at another lifecycle. Leave `loadEntry` and the remotes' `entryGlobalName` to nitro-ui-mf, which downloads, verifies and runs bundles. Module Federation keeps only the first plugin with a name, and development builds warn about the others. `registerPlugins` from nitro-ui-mf adds plugins at runtime. Only hosts list runtime plugins, because remotes load through the host's Module Federation instance. The example app's `remoteFallbackPlugin.tsx` is a fallback plugin.

## Cache

Hosts keep each remote's latest bundle on the device, in Application Support on iOS and in `noBackupFilesDir` on Android. Backups skip it, because hosts can download remotes again.

Release builds load a remote's bundle from the cache while it stays the same, so the remote starts without downloading it and works offline:

- For a remote listed by its manifest, the host downloads the manifest on each launch, and downloads the bundle again when the manifest lists a new build. A launch waits for that download. When the manifest fails to download, such as offline, the host uses the manifest that it cached with the bundle.
- For a remote listed by its bundle's URL, give each version its own URL, such as `https://example.com/mini/1.4.0/mini.[platform].js`. A new URL downloads the new version and replaces the cached one.

Development builds download a remote on every load, because dev servers rebuild remotes at the same URL, and use the cache only when the download fails.

A host caches a bundle once a module from it loads, so a bundle that fails to start never reaches the cache. It checks a cached bundle's signature on every load, like a downloaded one. When a cached bundle fails the check, such as after the host's key changes, the host downloads the remote again. When a cached bundle fails to start, such as after the host's shared packages change, the host removes it, so the next load downloads the remote. `registerRemotes` with `force` also downloads the remote again, even from the same URL. `clearRemoteCache` removes cached manifests and cached and preloaded bundles by remote name:

```ts
import { clearRemoteCache } from 'nitro-ui-mf'

await clearRemoteCache(['mini'])
```

On Android, an app that starts JavaScript outside `NitroActivity` calls `RemoteCacheDirectory.initialize(context)` first.

## Signing

Release builds only run signed remotes. With `signing`, a host checks every remote's signature with its RSA public key. `"verify": "lax"` also runs unsigned JavaScript remotes in development builds, which helps with a local remote server. Without `signing`, development builds run any remote.

A host only runs Hermes bytecode with a signature that it verified, because Hermes doesn't check bytecode for safety.

Create an RSA key pair of 2048 bits or more with OpenSSL. Keep the private key out of version control and give the host the public key:

```sh
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out mf-public.pem
```

A signature covers the bundle's bytes. It doesn't name the remote or its version, so a host also runs an older bundle signed with the same key, or another remote's bundle served at this remote's URL. Serve remotes over HTTPS from a location you control, and rotate the key when you need to retire old bundles.

## Remote

A remote is a NitroUI project whose `app.json` exposes modules:

```json
{
  "name": "Mini",
  "bundler": {
    "plugins": [
      ["nitro-ui-mf/plugin", {
        "name": "mini",
        "exposes": { "./Greeting": "./src/Greeting.tsx" },
        "shared": ["nitro-ui-navigation"]
      }]
    ]
  }
}
```

With `exposes`, the build becomes a Module Federation container named `mini` instead of the app from `entry`. An exposed module runs the first time a host requests it.

Build a bundle for each platform into a directory of its own, then sign it. Sign after building, because the signature covers the final bytes:

```sh
nitro-ui bundle --release --platform ios --output dist/ios/mini.js
nitro-ui-mf sign dist/ios/mini.js --private-key private.pem
```

The build also writes `mf-manifest.json` next to the bundle, so a host can list `https://example.com/mini/[platform]/mf-manifest.json`. A manifest names its bundle by file name, and lists a build version that changes whenever the bundle's code does. Upload the bundle before its manifest, and serve both without HTTP caching, so that a host doesn't cache an older bundle under a newer manifest's build version. `"manifest": false` turns manifests off, and `"manifest": { "fileName": "[platform]-manifest.json" }` names them, where `[platform]` becomes the platform. A signature covers only the bundle, so a host still only runs bundles signed with its key, whatever a manifest lists. A host refuses a manifest with `getPublicPath`, which Module Federation would run as code.

`--release` builds Hermes bytecode for Release hosts. Without it, `nitro-ui bundle` builds JavaScript for development hosts. A host only runs a remote of its own build type. Signed bundles use Re.Pack's format: the bundle, then `/* RCSSB */` and an RS256 JWT whose `hash` is the bundle's SHA-256, padded to 1280 bytes. Signing a bundle again replaces its signature.

A remote's PNG, JPEG and WebP images and its TrueType and OpenType fonts are part of its bundle, because the host's app build doesn't include them. They download, cache and verify with the remote's code, so keep them small. An image loads at scale 1 from its smallest file, like images from a dev server. A font registers when the module that imports it first runs.

Shared packages work as in Module Federation and Re.Pack. A remote bundles its own copy of each package in its `shared` list, and runs a shared copy instead when one satisfies its `requiredVersion`: the host's, or one that another remote shares. Without one, the remote runs its own copy and shares it with the remotes that load after it. `requiredVersion` is the range in the remote's `shared` settings, else the range in its package.json, else `^` and the version the remote builds with, and ranges work as in npm. The remote checks them when a module that imports the package first runs.

| Setting | Effect |
| --- | --- |
| `requiredVersion` | The versions the remote runs with, such as `^19.3.0`. A string entry, as in `{ "lodash": "^4.17.0" }`, sets it. |
| `singleton` | Runs one copy: the one that already runs, even when its version doesn't satisfy `requiredVersion`. The remote warns then. |
| `strictVersion` | With `singleton`, fails instead of warning. |
| `import: false` | Leaves the remote's own copy out, so the remote only runs with a host that shares the package. |
| `version` | The version of the remote's own copy. By default, the one in the package's package.json. |
| `eager` | Has no effect. A NitroUI remote is one bundle, so every package in it is eager. |

The packages that every host shares, such as React and the renderer, are singletons that remotes never bundle. A remote built with React 19.3.0 runs with a host on React 19.4.2, and warns on React 20. Mark packages that keep state, such as nitro-ui-navigation, as `singleton` in the host and its remotes, so that a remote doesn't run a second copy. `nitro-ui-runtime` becomes an empty module in a remote, because the host has already set up the runtime. The build warns when the remote bundles its own copy of another module from a shared package.

### Development server

Serve a remote to development hosts with `nitro-ui-mf start` in the remote's project:

```sh
nitro-ui-mf start --port 8082 --private-key private.pem
```

It serves the remote's manifest as `ios/mf-manifest.json` and `android/mf-manifest.json`, next to `ios/remote.js` and `android/remote.js`, and also serves the bundle as `<name>.ios.js` and `<name>.android.js`. It builds the remote when a host first requests it, and rebuilds it after a file changes. Changes in `node_modules`, in hidden files and directories, and in the top-level `dist`, `build`, `ios` and `android` directories don't count. A development host that loaded the remote from the server reloads the remote when it changes. React Refresh then renders the new versions of the remote's components in place and keeps their state, as hot updates do for the host's own code. `--private-key` signs each build for hosts with `signing`. `--release` serves Hermes bytecode for Release hosts, which don't reload.

### Remotes that load remotes

A remote can list `remotes` like a host and load them with `import()`, or with `loadRemote` and `registerRemotes` from `nitro-ui-mf`:

```json
["nitro-ui-mf/plugin", {
  "name": "mini",
  "exposes": { "./Greeting": "./src/Greeting.tsx" },
  "remotes": { "cards": "cards@https://example.com/cards/[platform]/mf-manifest.json" }
}]
```

Every remote loads through the host's Module Federation instance, because the host shares nitro-ui-mf. The host checks each remote's signature with its own key, and every remote uses the host's shared packages. When the host first initializes a remote, the remote registers its own remotes with the host. A remote that the host or another remote already registered keeps its entry, and an alias that another remote already uses is an error.
