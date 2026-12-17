# NitroUI Widgets

Use `nitro-ui-widgets` to write home screen widgets in TypeScript and JSX. A widget is a function from data to a small tree of views. Widget files use JSX but don't run React: there is no state or effects, and each timeline entry renders once.

The views are platform neutral. On iOS they render through `nitro-ui-swiftui`, because WidgetKit only draws SwiftUI. Android will render the same views with Glance. Until then, rendering a widget on Android throws.

The widget extension runs your widgets in a Hermes runtime without the renderer or layout engine.

## Setup

```sh
bun add nitro-ui-widgets
```

Put widgets in a `widgets/` directory, one per `*.widget.tsx` file. Give the directory its own `tsconfig.json` so its JSX compiles against this package instead of React:

```json
{
  "extends": "nitro-ui-cli/tsconfig.json",
  "compilerOptions": { "jsxImportSource": "nitro-ui-widgets" },
  "include": ["."]
}
```

`bun run nitro-ui prepare` reads each widget's `kind`, name and sizes from its source without running it, so write those fields as literals. It generates the `NitroUIAppWidgets` Swift product.

Add the widget extension target to a project made from the starter template with:

```sh
bun run nitro-ui add-widgets
bun run nitro-ui prepare
```

This adds a `NitroUIWidgets` target that bundles the widgets before compiling, links `NitroUIAppWidgets`, and compiles the `ios/NitroUIWidgets/NitroUIWidgetBundle.swift` entry point that `nitro-ui prepare` writes. If the project differs too much from the template, add the target by hand:

- link `NitroUIAppWidgets` from the `.nitro/app` package,
- run `"$NITRO_BUN_BINARY" "$NITRO_CLI_PATH" bundle --widgets --root "$NITRO_PROJECT_ROOT" --xcode` before compiling,
- base its build configurations on `.nitro/NitroUI.xcconfig`,
- set `ios.widgetExtension` in `app.json` if the extension folder isn't `NitroUIWidgets`, and include the generated `NitroUIWidgetBundle.swift` in the extension target (without adding a second `@main` `WidgetBundle`).

### Sharing data with the app

Set an App Group in app.json to share data between the app and its widgets:

```json
{
  "name": "MyApp",
  "ios": { "appGroup": "group.com.example.myapp" }
}
```

`nitro-ui prepare` then writes entitlements with the group for every target, signs each target with them through `.nitro/NitroUI.xcconfig`, and adds the group to each Info.plist as `NitroUIAppGroup`. With automatic signing, Xcode registers the group the first time it builds.

If a target needs other entitlements too, such as push notifications, give it its own file. Copy `.nitro/ios/<Target>.entitlements` into your `ios` directory, set the target's `CODE_SIGN_ENTITLEMENTS` build setting to the copy, and add your entitlements there. `nitro-ui prepare` never changes that file, and warns when the group is missing from it.

The app stores data for a widget kind, which also reloads that kind's timelines. The widget reads it in `timeline()`:

```ts
// In the app
Widgets.setData('next-event', { title: 'Standup', start: start.getTime() })

// In the widget
const data = Widgets.getData('next-event')
```

Data is stored as JSON, and `getData` returns `unknown`, because an older app version may have written it. Check its shape before use. For larger or binary data, open a shared store with `new MMKV({ id: 'widgets', appGroup: Widgets.appGroup })` from `nitro-mmkv`.

`Widgets.getPlacedWidgets()` lists the widgets the user placed, with their kinds and families.

## Writing a widget

```tsx
import { Column, DateText, defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget<{ title: string; start: Date }>({
  kind: 'next-event',
  displayName: 'Next event',
  description: 'Shows your next event.',
  families: ['small'],
  placeholder: { title: 'Event', start: new Date() },
  async timeline() {
    const event = { title: 'Standup', start: new Date(Date.now() + 15 * 60_000) }
    return { entries: [{ date: new Date(), data: event }], refresh: event.start }
  },
  render(event) {
    return (
      <Column alignment="start" spacing={4}>
        <Text variant="headline">{event.title}</Text>
        <DateText date={event.start} format="relative" color="secondary" />
      </Column>
    )
  },
})
```

`timeline()` returns every entry up front, and each entry is rendered before WidgetKit gets the timeline. `DateText` with the `relative` or `timer` format keeps counting on screen without new entries.

`timeline()` has 10 seconds to return, and 2 seconds when `context.isPreview` is true. The widget gallery shows the first entry of the timeline when it returns in time, and the placeholder otherwise. When a timeline throws or runs out of time, debug builds show the error on the widget, and release builds log it and keep showing the last timeline that succeeded, or the redacted placeholder if there is none. WidgetKit asks again 15 minutes later.

## Letting users edit a widget

On iOS 17 and later, users long-press a widget and choose Edit Widget to change its `parameters`. `context.configuration` holds the values, typed from the declaration, in both `timeline()` and `render()`:

```tsx
export default defineWidget({
  kind: 'scores',
  displayName: { en: 'Scores', de: 'Spielstände' },
  description: 'Live scores for a team.',
  families: ['small', 'medium'],
  parameters: [
    { name: 'team', title: 'Team', type: 'dynamic' },
    { name: 'league', title: 'League', type: 'enum', default: 'nba', options: [{ value: 'nba', title: 'NBA' }, { value: 'nfl', title: 'NFL' }] },
    { name: 'showOdds', title: 'Show odds', type: 'boolean', default: false },
  ],
  placeholder: sampleScores,
  async timeline(context) {
    const scores = await loadScores(context.configuration.league, context.configuration.team)
    return { entries: [{ date: new Date(), data: scores }], refresh: 'atEnd' }
  },
  render(scores, context) {
    return <ScoreList scores={scores} odds={context.configuration.showOdds} />
  },
})
```

Parameter types are `string`, `number`, `boolean`, `enum` with fixed `options`, and `dynamic`, whose choices the app sets at run time. Edit Widget lists them in order, and the first is the default:

```ts
Widgets.setParameterOptions('scores', 'team', teams.map((team) => ({ value: team.id, title: team.name })))
```

A parameter without a `default` may be `undefined`. `nitro-ui prepare` reads parameters from the source and writes an App Intent for each configurable widget into `ios/NitroUIWidgets/NitroUIWidgetBundle.swift`, the extension's entry point, so write them as a literal array. On iOS 16 the widget can't be edited and renders with the defaults.

`displayName`, `description` and the titles of parameters and options take a string or translations by language code. The widget's name and description follow the user's languages. Edit Widget shows parameter and option titles in the base language (English if present, otherwise the first translation), because Xcode reads App Intent titles at build time and only from a String Catalog.

## Opening the app at a URL

Give an entry a `url` to open it when the widget is tapped while that entry shows. Without one, a tap opens the app. Medium and larger widgets can also wrap views in `Link`, so different parts open different URLs:

```tsx
return { entries: [{ date: new Date(), data: event, url: `/events/${event.id}` }], refresh: event.start }

<Link url={`/events/${event.id}`}>
  <Text>{event.title}</Text>
</Link>
```

URLs are absolute, such as `myapp://events/42`, or paths when app.json sets `scheme`. The app receives them with `Linking.addURLListener` from `nitro-links`.

## Buttons and toggles

On iOS 17 and later, `Button` and `Toggle` run code without opening the app. Each names one of the widget's `actions`, which runs in the widget extension. When it returns, WidgetKit reloads the widget:

```tsx
export default defineWidget({
  kind: 'todos',
  // ...
  actions: {
    complete({ payload, value }) {
      if (typeof payload !== 'string') return
      const done = new Set(doneIds())
      if (value === true) done.add(payload)
      else done.delete(payload)
      Widgets.setData('todos', { done: [...done] })
    },
    refresh() {},
  },
  render(todos) {
    return (
      <Column alignment="start">
        {todos.map((todo) => (
          <Toggle action="complete" payload={todo.id} isOn={todo.done}>
            <Text>{todo.title}</Text>
          </Toggle>
        ))}
        <Button action="refresh">
          <Icon image={{ sfSymbol: 'arrow.clockwise' }} />
        </Button>
      </Column>
    )
  },
})
```

A toggle flips on screen right away and passes its new state as `value`. `payload` is stored as JSON in the App Intent, so keep it to an id. An action has 10 seconds.

The app hears about every action, after the widget's handler, with `Widgets.addActionListener((event) => ...)`, where `event` has `kind`, `name`, `payload` and `value`. Actions that ran while the app wasn't running arrive when it next listens or becomes active. An action without a handler in the widget only reaches the app. On iOS 16, buttons and toggles draw only their labels.

## Views

| View | Props | iOS | Android (planned) |
|------|-------|-----|-------------------|
| `Column` | `alignment` start, center or end; `justify` top, center or bottom; `spacing` | `VStack` | `Column` |
| `Row` | `alignment` top, center or bottom; `justify` start, center or end; `spacing` | `HStack` | `Row` |
| `Box` | `alignment` such as `topStart` or `bottomEnd` | `ZStack` | `Box` |
| `Text` | `variant`, `size`, `weight`, `monospaced`, `color`, `maxLines`, `strikethrough` | `Text` | `Text` |
| `DateText` | `date`, `format` relative, timer, time, date or offset, and the text props | `Text(date, style:)` | `Text` or `Chronometer` |
| `Icon` | `image`, the same `{ sfSymbol }` or `{ materialSymbol }` source as `Image`; `size`, `color` | `Image(systemName:)` | A Material Symbol drawable |
| `Spacer` | `size`, the smallest space it leaves | `Spacer` | `Spacer` |
| `Link` | `url`; opens it when its children are tapped, in medium and larger widgets | `Link` | `actionStartActivity` |
| `Button` | `action`, `payload`; runs the action when tapped | `Button(intent:)` | `actionRunCallback` |
| `Toggle` | `action`, `payload`, `isOn` | `Toggle(isOn:intent:)` | `Switch` |
| `Image` | `source` `{ asset }` from `widgets/assets` or `{ key }` from `Widgets.preloadImages`; `contentMode` fit or fill; `tint` | `Image(uiImage:)` | `Image` |
| `Rectangle`, `Circle`, `Capsule` | `fill`, `fillGradient`, `stroke`, `lineWidth`; `radius` rounds a rectangle | Shapes | `Box` with a background |
| `Divider` | `color` | `Divider` | `Box` |
| `ProgressBar`, `ProgressRing` | `value` and `total`, or `start` and `end` to advance by itself; `color`, `label` | `ProgressView` | `LinearProgressIndicator`, `CircularProgressIndicator` |
| `Gauge` | `value`, `total`, `style` linear, circular or capacity; `color`, `label` | `Gauge` | `CircularProgressIndicator` |
| `Chart` | `kind` bar, line, area or point; `points` of `{ label, value, series }`; `color`, `showAxes` | Swift Charts | A bitmap |

Every view except `Spacer` also takes `padding`, `width`, `height`, `fillWidth`, `fillHeight`, `background`, `backgroundGradient`, `border`, `cornerRadius`, `shadow`, `opacity`, `rotation` and `offset`. Text takes `fontFamily` for a font listed in `fonts` in app.json, `gradient`, and `numericTransition`, which animates digits between entries.

### Lock Screen, StandBy and tinted widgets

WidgetKit draws widgets in three rendering modes: `fullColor` on the home screen, `accented` when the user tints their widgets, and `vibrant` on the Lock Screen and in StandBy. Mark views that should take the tint color with `accentable`, hide views that make no sense in a mode with `renderingModes`, such as a photo with `renderingModes={['fullColor']}`, and hide private content on a locked device with `privacySensitive`. The `accessoryCircular`, `accessoryRectangular` and `accessoryInline` families are for the Lock Screen, where `Gauge` fits well.

### Images and fonts

Put image files in `widgets/assets`, and `nitro-ui bundle --widgets` copies them into the extension: `<Image source={{ asset: 'logo.png' }} />`. For images from the network, the app downloads them into the App Group first, since widgets can't wait for downloads while they render:

```ts
await Widgets.preloadImages([{ key: 'avatar', url: user.avatarURL }])
Widgets.reloadTimelines('profile')
// In the widget: <Image source={{ key: 'avatar' }} contentMode="fill" width={40} height={40} cornerRadius={20} />
```

List font files in app.json as `"fonts": ["assets/fonts/Inter.ttf"]`. The extension bundles them, `nitro-ui prepare` lists them in its Info.plist, and `fontFamily="Inter"` uses them. `justify` matters when a stack fills more space than its content needs. Text `variant`s scale with the system text size; a fixed `size` doesn't.

## Reloading from the app

After the app changes data a widget shows, ask WidgetKit for new timelines:

```ts
import { Widgets } from 'nitro-ui-widgets'

Widgets.reloadTimelines('next-event')
```

## Limits

- iOS only for now. Android rendering through Glance is planned.
- Widgets are display-only. Buttons that run App Intents are not supported yet.
- The extension links only the Nitro modules your widgets import. Widgets get `console`, timers, `URL`, `TextEncoder` and `TextDecoder`. `fetch`, `Headers`, `AbortController` and `ReadableStream` work too, and the extension links networking only when your widgets, or packages they import, use one of them. Packages that can't run in an app extension, such as `nitro-links` or the renderer, set `"nitroUIAppExtension": false` in package.json, and bundling fails when a widget imports one. `nitro-ui bundle --widgets` also fails when widgets import a native package that `nitro-ui prepare` didn't link, so run prepare after adding one.
- Widget extensions have a memory limit of about 30 MB. Every timeline entry is rendered ahead of time, so debug builds warn above 30 entries. Under memory pressure the extension collects garbage, and under critical pressure it unloads the runtime between requests.
