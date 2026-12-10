import { createSwiftUITree, type SwiftUITree } from 'nitro-ui-swiftui'
import type { WidgetColor } from './components'
import type { JSXElement } from './jsx-runtime'
import type { WidgetContext, WidgetFamily, WidgetTimeline } from './specs/WidgetProvider.nitro'

export interface TimelineEntry<T> {
  date: Date
  data: T
}

export interface Timeline<T> {
  entries: ReadonlyArray<TimelineEntry<T>>
  /** When WidgetKit should ask for the next timeline. */
  refresh: 'atEnd' | 'never' | Date
}

export interface WidgetDefinition<T> {
  /** A stable identifier. Changing it removes the widget from home screens. */
  kind: string
  displayName: string
  description: string
  families: ReadonlyArray<WidgetFamily>
  background?: WidgetColor
  /** Data for the redacted placeholder and the gallery. Must not need I/O. */
  placeholder: T
  timeline(context: WidgetContext): Timeline<T> | Promise<Timeline<T>>
  render(data: T, context: WidgetContext): JSXElement
}

/** A widget with its data type erased, so a bundle can hold widgets with different data. */
export interface Widget {
  kind: string
  displayName: string
  description: string
  families: ReadonlyArray<WidgetFamily>
  background: WidgetColor | undefined
  placeholder(context: WidgetContext): SwiftUITree
  timeline(context: WidgetContext): Promise<WidgetTimeline>
}

// TODO: Render Glance trees here once Android widgets exist.
function render(element: JSXElement): SwiftUITree {
  return createSwiftUITree(element)
}

/** Declares a widget. `nitro-ui prepare` reads the metadata, and the extension's JavaScript serves it. */
export function defineWidget<T>(definition: WidgetDefinition<T>): Widget {
  return {
    kind: definition.kind,
    displayName: definition.displayName,
    description: definition.description,
    families: definition.families,
    background: definition.background,
    placeholder(context) {
      return render(definition.render(definition.placeholder, context))
    },
    async timeline(context) {
      const timeline = await definition.timeline(context)
      const entries = timeline.entries.map((entry) => ({ date: entry.date.getTime(), view: render(definition.render(entry.data, context)) }))
      if (timeline.refresh instanceof Date) {
        return { entries: entries, reloadPolicy: 'after', reloadDate: timeline.refresh.getTime() }
      }
      return { entries: entries, reloadPolicy: timeline.refresh }
    },
  }
}
