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
