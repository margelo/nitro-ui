# React Nitro MMKV

Use `react-nitro-mmkv` to persist settings and cached data across app launches. The module uses MMKV on iOS and 64-bit Android.

Install the package as an app dependency.

```sh
bun add react-nitro-mmkv
```

Rebuild the native app after installation. The starter runs `react-nitro prepare`
during installation to discover the module from `package.json`.
On iOS, the generated `ReactNitroApp` Swift package links and
registers the module when the app calls `reactNitroRegisterAppModules()` at
startup, as in the starter project.

On Android, `NitroActivity` initializes MMKV before the JavaScript bundle runs.
If you host the runtime outside `NitroActivity`, call
`StorageModule.initialize(applicationContext)` before evaluating JavaScript.

Open the default store with `createMMKV()` or pass a stable ID for a separate
store. Reopening the same ID reads the same data.

```ts
import { createMMKV } from 'react-nitro-mmkv'

const storage = createMMKV()
const cache = createMMKV({ id: 'response-cache' })

storage.set('theme', 'dark')
storage.set('launchCount', 1)
storage.set('onboardingComplete', false)
cache.set('response', JSON.stringify({ status: 'ready' }))

const theme = storage.getString('theme')
const launchCount = storage.getNumber('launchCount')
const onboardingComplete = storage.getBoolean('onboardingComplete')
const keys = storage.getAllKeys()
const wasRemoved = cache.remove('response')
```

`set` accepts strings, numbers, booleans, and `ArrayBuffer` values. Read a key
with the getter for the type you stored. A missing key returns `undefined`.
Use `contains` to check for a key, `clearAll` to empty a store, and `trim` to
reclaim unused space. `length` is the key count and `byteSize` is the number of
bytes in use.

The default store ID is `mmkv.default`. Calls are synchronous, so keep values
small. Data is unencrypted and scoped to the app.
