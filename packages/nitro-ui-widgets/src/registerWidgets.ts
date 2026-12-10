// Console, timers and URL. Networking globals are not installed: widgets that fetch import
// `nitro-networking`, so the extension links it only when a widget uses it.
import 'nitro-ui-runtime/headless'
import type { Widget } from './defineWidget'
import { WidgetProvider } from './specs/WidgetProvider.nitro'

// Native code keeps each provider, and this keeps the JavaScript callbacks it calls.
const providers: WidgetProvider[] = []

/** Serves widgets to WidgetKit. The widget bundle that `nitro-ui bundle` generates calls this. */
export function registerWidgets(widgets: ReadonlyArray<Widget>): void {
  for (const widget of widgets) {
    const provider = new WidgetProvider(
      widget.kind,
      (context) => widget.timeline(context),
      (context) => widget.placeholder(context),
    )
    providers.push(provider)
  }
}
