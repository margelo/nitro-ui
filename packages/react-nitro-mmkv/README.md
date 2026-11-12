# React Nitro MMKV

Use `react-nitro-mmkv` to persist settings and cached data across app launches. The module uses MMKV on iOS and 64-bit Android.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-mmkv
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-mmkv"]
}
```

Run `bun run react-nitro prepare` after editing `app.json` and rebuild the
native app. On iOS, the generated `ReactNitroApp` Swift package links and
registers the module when the app calls `reactNitroRegisterAppModules()` at
startup, as in the starter project.

On Android, initialize storage from the host before evaluating the
JavaScript bundle. For an app using `NitroActivity`:

```kotlin
import android.os.Bundle
import com.margelo.nitro.storage.StorageModule
import com.margelo.reactnitro.runtime.NitroActivity

class MainActivity : NitroActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    StorageModule.initialize(applicationContext)
    super.onCreate(savedInstanceState)
  }
}
```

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
