<p align="center">
  <a href="https://nitro-ui.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme-banner-dark.png">
      <img alt="nitroUI: the native React we always wanted." src=".github/assets/readme-banner-light.png">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://nitro-ui.com/docs"><img alt="Docs" src=".github/assets/readme-link-docs.svg"></a><!--
  --><img alt="" src=".github/assets/readme-link-dot.svg"><!--
  --><a href="https://nitro-ui.com/docs/installation"><img alt="Installation" src=".github/assets/readme-link-installation.svg"></a><!--
  --><img alt="" src=".github/assets/readme-link-dot.svg"><!--
  --><a href="https://nitro-ui.com/docs/native-modules"><img alt="Native modules" src=".github/assets/readme-link-native-modules.svg"></a><!--
  --><img alt="" src=".github/assets/readme-link-dot.svg"><!--
  --><a href="CONTRIBUTING.md"><img alt="Contributing" src=".github/assets/readme-link-contributing.svg"></a>
</p>

**NitroUI** builds native iOS and Android apps with React and TypeScript.

- 📱 Renders real UIKit and Android views, synchronously on the main thread
- 🔌 Calls Swift and Kotlin through typed bindings that [Nitro](https://nitro.margelo.com/) generates from your TypeScript spec
- 📐 Lays out with Lynx Starlight by default, or Yoga
- 🗂️ Checks `ios/` and `android/` into your repo instead of regenerating them

## Example

```tsx
import { Text, View } from 'nitro-ui-renderer'

export function App() {
  return (
    <View layout={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
      <Text fontSize={28} fontWeight="bold">
        Field notes
      </Text>
      <Text>A notebook for your next walk.</Text>
    </View>
  )
}
```

## Quick start

```sh
bunx create-nitro-ui@latest MyApp
cd MyApp
bun run start
```

Press `i` for iOS or `a` for Android. iOS needs an Apple Silicon Mac with Xcode 27, and Android builds on a Mac or x86-64 Linux. The [installation guide](https://nitro-ui.com/docs/installation) covers the full setup.

Coming from React Native or Expo? Give your coding agent the [migration skill](packages/nitro-ui-cli/skills/nitro-ui-migrate-react-native/SKILL.md).

## License

NitroUI is built by [Margelo](https://margelo.com) and released under the [MIT license](LICENSE).
