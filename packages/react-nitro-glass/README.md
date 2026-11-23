# React Nitro Glass

Use `react-nitro-glass` to render Apple's Liquid Glass material behind your views. The material requires iOS 26 or later. On Android and earlier iOS versions, the views render as plain views.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-glass
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-glass"]
}
```

Run `bun run react-nitro prepare` after editing `app.json` and rebuild the
native app.

Wrap content in a `LiquidGlassView`. Children render on top of the glass.

```tsx
import { LiquidGlassView } from 'react-nitro-glass'
import { Text } from 'react-nitro-renderer'

export function Card() {
  return (
    <LiquidGlassView interactive style={{ cornerRadius: 24 }} layout={{ padding: 20 }}>
      <Text>Hello from glass</Text>
    </LiquidGlassView>
  )
}
```

`LiquidGlassView` accepts the standard view props and these:

| Prop | Default | Description |
|------|---------|-------------|
| `effect` | `'regular'` | `'regular'` or `'clear'`. `'none'` removes the material. |
| `interactive` | `false` | The glass grows and shimmers when pressed. |
| `tintColor` | none | The tint of the glass in `0xRRGGBBAA` format. |
| `colorScheme` | `'system'` | `'light'`, `'dark'`, or `'system'`. |
| `animated` | `true` | Animates changes to the glass. |
| `animationDuration` | UIKit's duration | The duration of glass animations in milliseconds. |

Place several `LiquidGlassView`s in a `LiquidGlassContainerView` to render them
as one combined material. Views closer than `spacing` merge into one shape.

```tsx
import { LiquidGlassContainerView, LiquidGlassView } from 'react-nitro-glass'

export function Controls() {
  return (
    <LiquidGlassContainerView spacing={24} layout={{ flexDirection: 'row' }}>
      <LiquidGlassView style={{ cornerRadius: 32 }} layout={{ width: 64, height: 64 }} />
      <LiquidGlassView style={{ cornerRadius: 32 }} layout={{ width: 64, height: 64, marginLeft: 8 }} />
    </LiquidGlassContainerView>
  )
}
```

`isLiquidGlassSupported` is `true` when the device renders the material. Use it
to give views a fallback background elsewhere. On iOS 26, it is `false` when
the app sets `UIDesignRequiresCompatibility` to `YES` in its `Info.plist`.

```tsx
import { isLiquidGlassSupported, LiquidGlassView } from 'react-nitro-glass'

export function Badge() {
  return <LiquidGlassView style={{ background: isLiquidGlassSupported ? undefined : 0xffffffcc, cornerRadius: 12 }} />
}
```
