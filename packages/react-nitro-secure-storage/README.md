# React Nitro Secure Storage

An optional native module for small credentials on iOS and Android.

Add `react-nitro-secure-storage` as a dependency and include its path in your app's
`app.json` modules. Keep any module paths your app already uses.

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-secure-storage"]
}
```

Run `bun run react-nitro prepare` and rebuild your native app. On Android, initialize
the service with your application context before the runtime starts.

```kotlin
import com.margelo.nitro.securestorage.SecureStorageAndroid

// In Application.onCreate, after super.onCreate().
SecureStorageAndroid.initialize(this)
```

```ts
import { SecureStorage } from 'react-nitro-secure-storage'

SecureStorage.setString('account.session', sessionToken)
const restoredToken = SecureStorage.getString('account.session')

// Remove the token on sign-out.
SecureStorage.remove('account.session')
```

Calls are synchronous and intended for occasional credential access. Keys must be
nonempty strings, and values may be empty. A missing entry returns `undefined`.
Removing a missing entry succeeds. Invalid keys, unavailable storage, failed
writes and decryption errors throw.

iOS stores credentials in the app's Keychain as device-only entries accessible
after the first unlock. Android stores AES-GCM ciphertext in the app's
no-backup directory with a key held by Android Keystore. Android access is scoped
to a single app process. Remove saved credentials explicitly when signing out.
