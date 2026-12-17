// Console, timers and URL. Networking globals are not installed: widgets that fetch import
// `nitro-ui-widgets/fetch`, so the extension links nitro-networking only when a widget uses it.
import 'nitro-ui-runtime/core'
import type { Control } from './defineControl'
import type { LiveActivity } from './defineLiveActivity'
import type { Widget } from './defineWidget'
import { savedEntries, saveTimeline } from './savedTimeline'
import { ControlProvider } from './specs/Controls.nitro'
import { LiveActivityProvider } from './specs/LiveActivities.nitro'
import { WidgetProvider } from './specs/WidgetProvider.nitro'
import { configureURLScheme } from './urls'

// Without this, a widget that calls fetch would fail with "fetch is not a function".
if (typeof Reflect.get(globalThis, 'fetch') !== 'function') {
  Object.defineProperty(globalThis, 'fetch', {
    value: () => {
      throw new Error("Widgets don't get fetch by default. Add `import 'nitro-ui-widgets/fetch'` to the widget file that fetches, then run nitro-ui prepare.")
    },
    writable: true,
    configurable: true,
  })
}

// Native code keeps each provider, and this keeps the JavaScript callbacks it calls.
const providers: Array<WidgetProvider | LiveActivityProvider | ControlProvider> = []

/** Serves widgets to WidgetKit. The widget bundle that `nitro-ui bundle` generates calls this. */
export function registerWidgets(widgets: ReadonlyArray<Widget>, options: { scheme?: string; activities?: ReadonlyArray<LiveActivity>; controls?: ReadonlyArray<Control> } = {}): void {
  configureURLScheme(options.scheme)
  for (const widget of widgets) {
    const provider = new WidgetProvider(
      widget.kind,
      async (context) => {
        const timeline = await widget.timeline(context)
        saveTimeline(widget, context, timeline)
        return timeline
      },
      (entryId, context) => widget.renderEntry(entryId, context),
      (context) => widget.placeholder(context),
      (context) => savedEntries(widget, context),
      (action, value) => widget.perform(action, value),
    )
    providers.push(provider)
  }
  for (const activity of options.activities ?? []) {
    providers.push(
      new LiveActivityProvider(
        activity.kind,
        (attributes, state, isStale, family, isLuminanceReduced) => activity.render(attributes, state, isStale, family, isLuminanceReduced),
        (action, value) => activity.perform(action, value),
      ),
    )
  }
  for (const control of options.controls ?? []) {
    providers.push(
      new ControlProvider(
        control.kind,
        (configuration) => control.state(configuration),
        (value, configuration) => control.perform(value, configuration),
      ),
    )
  }
}
