# React Nitro Storage

Add `react-nitro-storage` to a React Nitro app to persist small string values,
such as settings or a cached response, across app launches. The module uses
MMKV on iOS and 64-bit Android.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-storage
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-storage"]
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

Use a stable ID to reopen the same store:

```ts
import { Storage } from 'react-nitro-storage'

const preferences = Storage.open('preferences')

export function getTheme(): 'system' | 'dark' {
  const value = preferences.getString('theme')
  return value === 'dark' ? 'dark' : 'system'
}

export function enableDarkTheme(): void {
  preferences.setString('theme', 'dark')
}

export function resetTheme(): void {
  preferences.remove('theme')
}
```

Each store has its own keys. `getString` returns `undefined` for a missing key,
and `remove` can be called on a missing key. Opening a store and operating on
it are synchronous, so keep the stored values small. The data is unencrypted
and scoped to the app.
