# NitroUI Widgets

Use `nitro-ui-widgets` to write Home Screen and Lock Screen widgets, Live Activities, and system controls in TypeScript and JSX for both iOS and Android.

Widget files use JSX, not React: there is no state or effects. `timeline()` fetches data once, and `render(data, context)` produces a lightweight view tree per active environment variant (`colorScheme`, `renderingMode`, `showsContainerBackground`, `layoutDirection`, BCP-47 `locale`, `timeZone`, `uses24HourClock`). On iOS, views render synchronously inside SwiftUI `View.body` in the widget extension's Hermes runtime so WidgetKit archives every appearance and rendering mode variant. On Android, views draw through Jetpack Glance with dual light/dark timeline trees, headless WorkManager refreshes after process death, Quick Settings Tiles for controls, and ongoing Live Updates notifications for Live Activities.

## Setup

```sh
bun add nitro-ui-widgets
```

Put widgets (`*.widget.tsx`), Live Activities (`*.activity.tsx`), and controls (`*.control.ts`) in a `widgets/` directory with its own `tsconfig.json` so JSX compiles against `nitro-ui-widgets`:

```json
{
  "extends": "nitro-ui-cli/tsconfig.json",
  "compilerOptions": { "jsxImportSource": "nitro-ui-widgets" },
  "include": ["."]
}
```

Add the iOS widget extension target and prepare both native projects:

```sh
bun run nitro-ui add-widgets
bun run nitro-ui prepare
```

`nitro-ui prepare` reads literal metadata (`kind`, `displayName`, `description`, `families`, `parameters`, `recommendations`, `background`, `backgroundGradient`, `push`, etc.) from your files without running them.

If your Xcode project differs from the starter template, configure the extension target by hand:

- Link `NitroUIAppWidgets` from `.nitro/app`.
- Run `"$NITRO_BUN_BINARY" "$NITRO_CLI_PATH" bundle --widgets --root "$NITRO_PROJECT_ROOT" --xcode` before compiling.
- Base its build configurations on `.nitro/NitroUI.xcconfig`.
- Set `ios.widgetExtension` in `app.json` if the extension folder isn't `NitroUIWidgets`, and include the generated `NitroUIWidgetBundle.swift` without adding a second `@main` `WidgetBundle`.

### Sharing data with the app

Set an App Group in `app.json` on iOS to share data between the app and its widget extension:

```json
{
  "name": "MyApp",
  "ios": { "appGroup": "group.com.example.myapp" }
}
```

`nitro-ui prepare` writes entitlements for both targets and adds the group to each `Info.plist`. On Android, shared storage uses app-private `SharedPreferences` and needs no App Group.

If a target needs other entitlements too, such as push notifications, give it its own file. Copy `.nitro/ios/<Target>.entitlements` into your `ios` directory, set the target's `CODE_SIGN_ENTITLEMENTS` build setting to the copy, and add your entitlements there. `nitro-ui prepare` never changes that file, and warns when the group is missing from it.

```ts
// In the app (automatically reloads timelines and any matching control)
Widgets.setData('next-event', { title: 'Standup', start: start.getTime() })

// In the widget
const data = Widgets.getData('next-event')
```

`getData` returns `unknown`; validate its shape (for example with `zod`) before use. For larger or binary data, open a shared store with `new MMKV({ id: 'widgets', appGroup: Widgets.appGroup })` from `nitro-mmkv`. Call `await Widgets.getPlacedWidgets()` to list placed widgets and their families.

## Writing a widget

```tsx
import { Column, DateText, defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget<{ title: string; start: Date }>({
  kind: 'next-event',
  displayName: { en: 'Next event', de: 'Nächstes Ereignis' },
  description: 'Shows your next event.',
  families: ['small', 'medium'],
  backgroundGradient: { colors: ['#0F172A', '#1E1B4B'], direction: 'diagonal' },
  contentMarginsDisabled: false,
  containerBackgroundRemovable: true,
  push: true,
  placeholder: { title: 'Event', start: new Date() },
  async timeline() {
    const start = new Date(Date.now() + 15 * 60_000)
    return {
      entries: [{ date: new Date(), url: '/events/standup', relevance: { score: 85, duration: 900 }, data: { title: 'Standup', start: start } }],
      refresh: start,
    }
  },
  render(event) {
    return (
      <Column alignment="start" spacing={4} fillWidth fillHeight>
        <Text variant="headline">{event.title}</Text>
        <DateText date={event.start} format="relative" color="secondary" />
      </Column>
    )
  },
})
```

- `timeline()` has 10 seconds on iOS (2 seconds when `context.isPreview` is true). Debug builds display errors on the widget; release builds log the error, keep showing the last timeline that succeeded (or the redacted placeholder if there is none), and retry 15 minutes later.
- Use `relevance: { score, duration }`, `recommendations`, and `Widgets.invalidateRecommendations()` for iOS 17+ Smart Stacks.
- Set `push: true` and subscribe via `Widgets.addPushTokenListener((event) => ...)` to receive iOS 26+ WidgetKit push token updates.

## User-editable parameters

Declare a literal `parameters` array in `defineWidget`. On iOS 17+, users edit them via **Edit Widget** (App Intents); on Android, `nitro-ui prepare` wires `NitroWidgetConfigActivity` (`APPWIDGET_CONFIGURE`, `reconfigurable`) for per-widget configuration.

Supported parameter types:

- Primitives: `string`, `number`, `boolean`, `date`, `url`
- Choices: `enum`, `enumArray` (multi-select on iOS, checkboxes on Android)
- Dynamic choices: `dynamic` via `Widgets.setParameterOptions(kind, parameter, [{ value, title }])`
- Structured entities: `entity` via `Widgets.setEntityOptions(kind, parameter, [{ id, title, subtitle?, image?, fields? }])`
- iOS system pickers: `contact` (`IntentPerson`), `location` (`CLPlacemark`), `file` (`IntentFile`)

```ts
Widgets.setParameterOptions('scores', 'team', [{ value: 'bos', title: 'Boston' }])
Widgets.setEntityOptions('scores', 'workspace', [
  { id: 'ws-1', title: 'Core Team', subtitle: 'Pro · 12 members', image: 'bolt.shield.fill', fields: { tier: 'pro' } },
])
```

## Deep links, buttons, and toggles

Give timeline entries a `url` or wrap regions in `<Link url="/path">` to open routes in the app (handled with `Linking.addURLListener` from `nitro-links`).

Use `<Button action="name" payload={...}>` and `<Toggle action="name" isOn={...} style="switch" | "checkbox">` to run handlers in `actions` without opening the app (iOS 17+ App Intents; Android Glance `ActionCallback` + headless WorkManager). Subscribe to all widget, Live Activity, and control actions in your app with `Widgets.addActionListener((event) => ...)`.

## Live Activities and Android Live Updates

Declare a `*.activity.tsx` file with `defineLiveActivity` to render:

- **iOS 16.2+:** Lock Screen banner, Dynamic Island (`compact`, `minimal`, `expanded`), Apple Watch & CarPlay supplemental families (`context.family === 'small'`, `context.isLuminanceReduced`), `systemActionForegroundColor`, interactive `<Button>`/`<Toggle>` `actions`, and APNs push / push-to-start (`addPushTokenListener`, `addPushToStartTokenListener`, `addStatusListener`).
- **Android:** Ongoing Live Updates progress notifications (`Notification.ProgressStyle` on Android 16+, ongoing progress notification fallback on Android 8 to 15) with up to 3 inline `Notification.Action` buttons extracted from `lockScreen` `<Button>` nodes via `NitroLiveUpdateActionReceiver`.

```ts
const id = LiveActivities.start('focus', { task: 'Deep work' }, { step: 1, totalSteps: 5 }, { push: true })
await LiveActivities.update(id, { step: 2, totalSteps: 5 }, { alert: { title: 'Step 2' } })
await LiveActivities.end(id, { dismissal: 'immediate' })
```

`nitro-ui prepare` adds `NSSupportsLiveActivities` on iOS and `POST_NOTIFICATIONS`, `POST_PROMOTED_NOTIFICATIONS`, and `NitroLiveUpdateActionReceiver` on Android automatically.

## Controls and Quick Settings Tiles

Declare a `*.control.ts` file with `defineControl` (`type: 'button' | 'toggle'`) to power both iOS 18+ Control Center / Lock Screen / Action Button controls and Android Quick Settings Tiles (`NitroTileService`).

- Set `parameters` and `promptsForUserConfiguration: true` for configurable controls on iOS 18+. On Android, `nitro-ui prepare` automatically generates schemas and wires `ACTION_QS_TILE_PREFERENCES` on `NitroWidgetConfigActivity` when long-pressing a tile.
- Set `push: true` and call `Widgets.addControlPushTokenListener((event) => ...)` for iOS 18+ `ControlPushHandler` token updates.
- Call `Widgets.reloadControls(kind)` or `Widgets.reloadAllControls()` to refresh tiles and controls (`setData` and `removeData` reload matching controls automatically, including live updates while Android's Quick Settings shade is open).

## Views, Material You theming, and assets

| View | Props | iOS | Android |
| --- | --- | --- | --- |
| `Column`, `Row`, `Box` | `alignment`, `justify`, `spacing` | `VStack`, `HStack`, `ZStack` | `Column`, `Row`, `Box` |
| `List` | `alignment`, `spacing` | `VStack` | `LazyColumn` |
| `Text` | `variant`, `size`, `weight`, `monospaced`, `fontFamily`, `color`, `gradient`, `maxLines`, `strikethrough`, `numericTransition` | `Text` | `Text` |
| `DateText` | `date`, `format` (`relative`, `timer`, `time`, `date`, `offset`) | `Text(date, style:)` | Native `Chronometer` or `Text` |
| `Icon` | `image` (`{ sfSymbol }` / `{ materialSymbol }`), `size`, `color` | `Image(systemName:)` | Material Symbol vector drawable |
| `Spacer`, `Divider` | `size`, `color` | `Spacer`, `Divider` | `Spacer`, `Box` |
| `Link`, `Button`, `Toggle` | `url`, `action`, `payload`, `isOn`, `style` (`switch` / `checkbox`) | `Link`, `Button`, `Toggle` | `actionStartActivity`, `actionRunCallback`, `Switch` / `CheckBox` |
| `Image` | `source` (`{ asset }` or `{ key }`), `contentMode`, `tint` | `Image(uiImage:)` | `Image` |
| `Rectangle`, `Circle`, `Capsule` | `fill`, `fillGradient`, `stroke`, `lineWidth`, `radius` | Shapes | `Box` / gradient bitmap |
| `ProgressBar`, `ProgressRing`, `Gauge` | `value`/`total` or `start`/`end`, `style`, `color`, `label` | `ProgressView`, `Gauge` | `LinearProgressIndicator` / bitmap |
| `Chart` | `kind` (`bar`, `line`, `area`, `point`), `points`, `color`, `showAxes` | Swift Charts | Rendered bitmap |

- **Adaptive & Material You dynamic colors:** Every color prop (including `background`, `backgroundGradient`, `border`, `shadow`, Live Activities, and controls) accepts hex strings, `{ light, dark }` adaptive color pairs (`UIColor(dynamicProvider:)` on iOS and Glance `ColorProvider(day, night)` on Android), or semantic tokens (`primary`, `onPrimary`, `secondary`, `onSecondary`, `tertiary`, `accent`, `background`, `onBackground`, `surface`, `onSurface`, `surfaceVariant`, `onSurfaceVariant`, `primaryContainer`, `onPrimaryContainer`, `secondaryContainer`, `onSecondaryContainer`, `tertiaryContainer`, `onTertiaryContainer`, `outline`, `inverseSurface`, `inverseOnSurface`, `error`, `onError`).
- **Live environment & Lock Screen modes:** `render(data, context)` receives live `colorScheme`, `renderingMode` (`fullColor` / `accented` / `vibrant`), `showsContainerBackground`, `layoutDirection`, BCP-47 `locale`, `timeZone`, and `uses24HourClock`, alongside declarative `accentable`, `privacySensitive`, `renderingModes`, and accessory families (`accessoryCircular`, `accessoryRectangular`, `accessoryInline`).
- **Images & fonts:** Put bundled images in `widgets/assets/`, preload remote images via `Widgets.preloadImages`, and list custom fonts in `app.json`'s `fonts` array.

## Android registration, pinning, and headless refresh

Register your widgets, controls, and activities once in your app entry point:

```ts
import { Widgets } from 'nitro-ui-widgets'

Widgets.register(exampleWidgets, {
  scheme: 'myapp',
  controls: [pulseControl, quietModeControl],
  activities: [focusActivity],
})
```

Ensure your root `android/build.gradle.kts` declares `id("org.jetbrains.kotlin.plugin.compose") version "2.2.0" apply false` (see [revision 3](../nitro-ui-cli/upgrades/3-android-widgets.md)).

- **Headless WorkManager:** Gradle bundles Android widgets, controls, and activities into `assets/NitroWidgetBundle/widgets.js` (with Material Symbols transformed), for the same build type as the app. After process death, `NitroWidgetWorker` boots Hermes, initializes `StorageModule` (`nitro-mmkv`), runs queued actions, and redraws widgets and tiles.
- **Pinning & Android 15+ previews:** Check `Widgets.canPinWidgets`, call `await Widgets.requestPin(kind)` (passes live `EXTRA_APPWIDGET_PREVIEW`), and call `await Widgets.updatePreview(kind)` (also runs automatically on Android 15+ timeline updates via `AppWidgetManager.setWidgetPreview`).

## Previewing, hot reload, and limits

- Press `w` in the `nitro-ui start` terminal, press `⌘⇧W` in the iOS Simulator, or tap **Open Widget Preview** in the dev menu (`m`) to open the fullscreen interactive Widget Preview sheet on iOS and Android. It automatically discovers every `*.widget.tsx` file in `widgets/`, opens on a live 2-column gallery, and lets you focus a widget to swipe across families, run real `Button` and `Toggle` actions, inspect `Link` URLs in the Interaction Log, test Light/Dark/placeholder, Rendering Modes (`Full Color` / `Accented` / `Vibrant`), StandBy Container Background, `LTR` / `RTL` layout direction, and edit `parameters` in an inline drawer.
- While `nitro-ui start` runs, saving a widget file hot-reloads the open Widget Preview sheet and rebuilds the debug iOS extension bundle via the App Group.
- `fetch`, `Headers`, `AbortController`, and `ReadableStream` work in widgets without an import. The iOS extension links networking only when your widgets, or packages they import, use one of them, so run `nitro-ui prepare` after adding the first `fetch`.
- iOS widget extensions have a ~30 MB memory limit (debug builds warn above 30 timeline entries). Android `RemoteViews` caps total bitmap memory per update at `1.5 × screenWidth × screenHeight × 4` bytes (charts and rings clamp to 1024 px per axis, gradients to 64×64 px, and images downsample toward 512 px). Controls cannot directly foreground the app yet.
