import type { Control, LiveActivity, Widget } from 'nitro-ui-widgets'
import configurableWidget from './Configurable.widget'
import dataVizWidget from './DataViz.widget'
import focusActivity from './Focus.activity'
import interactiveWidget from './Interactive.widget'
import lockScreenWidget from './LockScreen.widget'
import networkWidget from './Network.widget'
import pulseControl from './Pulse.control'
import quietModeControl from './QuietMode.control'
import typographyWidget from './Typography.widget'
import visualsWidget from './Visuals.widget'

export interface ExampleWidgetEntry {
  title: string
  subtitle: string
  widget: Widget
}

export const exampleWidgetEntries: ReadonlyArray<ExampleWidgetEntry> = [
  {
    title: 'Typography & Layout',
    subtitle: 'Text variants, Abel font, DateText, stacks, modifiers, multi-entry timeline',
    widget: typographyWidget,
  },
  {
    title: 'Visuals & Media',
    subtitle: 'Shapes, gradients, Divider, SF/Material Icons, bundled + preloaded Images',
    widget: visualsWidget,
  },
  {
    title: 'Progress, Gauges & Charts',
    subtitle: 'ProgressBar, ProgressRing, 3 Gauge styles, bar/line/area/point Charts',
    widget: dataVizWidget,
  },
  {
    title: 'Interactive & Links',
    subtitle: 'Button, Toggle, actions, App Group data, shared MMKV, entry & nested Links',
    widget: interactiveWidget,
  },
  {
    title: 'Configurable Params',
    subtitle: 'string, number, boolean, enum, optional enum, and dynamic Edit Widget options',
    widget: configurableWidget,
  },
  {
    title: 'Lock Screen & Modes',
    subtitle: 'Accessory families, accentable, privacySensitive, renderingModes',
    widget: lockScreenWidget,
  },
  {
    title: 'Extension Fetch',
    subtitle: 'Headless fetch, Headers, URL, AbortController, TextEncoder/TextDecoder',
    widget: networkWidget,
  },
]

export const exampleWidgets: ReadonlyArray<Widget> = exampleWidgetEntries.map((entry) => entry.widget)
export const exampleControls: ReadonlyArray<Control> = [pulseControl, quietModeControl]
export const exampleActivities: ReadonlyArray<LiveActivity> = [focusActivity]
