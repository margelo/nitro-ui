# NitroUI Links

Use `nitro-links` to open URLs in other apps, such as the browser for `https` URLs.

Install the package as an app dependency and rebuild the native app.

```sh
bun add nitro-links
```

`Linking.openURL` opens the URL in the app that handles it. It rejects when no app can open the URL.

```ts
import { Linking } from 'nitro-links'

await Linking.openURL('https://nitro-ui.com')
```

## Receiving URLs

`Linking.addURLListener` calls a listener for each URL that opens the app, such as a tapped widget or a universal link. The first listener also receives the URL that launched the app. It returns a function that removes the listener.

```ts
import { Linking } from 'nitro-links'

const remove = Linking.addURLListener((url) => {
  // Route to the screen for url
})
```

Set `scheme` in app.json, such as `"scheme": "myapp"`, and `nitro-ui prepare` registers it in the iOS app's Info.plist. On Android, add an intent filter for the scheme to the main activity in `AndroidManifest.xml`:

```xml
<intent-filter>
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="myapp" />
</intent-filter>
```

The runtime's scene delegate and `NitroActivity` pass the URLs on, so apps that subclass them keep receiving URLs as long as they call `super`.

