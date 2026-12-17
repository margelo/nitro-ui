import { createSwiftUITree, type SwiftUITree } from 'nitro-ui-swiftui'
import type { WidgetColor } from './components'
import type {} from 'nitro-ui-runtime/core'
import type { JSXElement } from './jsx-runtime'
import { decodeAction } from './actions'
import { absoluteURL } from './urls'
import type { WidgetContext, WidgetFamily, WidgetTimeline } from './specs/WidgetProvider.nitro'

export interface TimelineEntry<T> {
  date: Date
  data: T
  /**
   * The URL the app opens when the widget is tapped while this entry shows, such as `myapp://events/42`,
   * or a path such as `/events/42` when app.json sets `scheme`. Without one, a tap opens the app.
   */
  url?: string
}

export interface Timeline<T> {
  entries: ReadonlyArray<TimelineEntry<T>>
  /** When WidgetKit should ask for the next timeline. */
  refresh: 'atEnd' | 'never' | Date
}

/** Text in one language, or translations keyed by language code, such as `{ en: 'Score', de: 'Spielstand' }`. */
export type LocalizedString = string | Readonly<Record<string, string>>

interface ParameterBase<Name extends string> {
  /** A lowerCamelCase identifier, used as the key in `context.configuration`. */
  name: Name
  title: LocalizedString
}

/**
 * A setting the user edits with Edit Widget, on iOS 17 and later. `nitro-ui prepare` reads parameters
 * from the source, so write them as a literal array in `defineWidget`.
 */
export type WidgetParameter<Name extends string = string> =
  | (ParameterBase<Name> & { type: 'string'; default?: string })
  | (ParameterBase<Name> & { type: 'number'; default?: number })
  | (ParameterBase<Name> & { type: 'boolean'; default?: boolean })
  | (ParameterBase<Name> & { type: 'enum'; options: ReadonlyArray<{ value: string; title: LocalizedString }>; default?: string })
  /** Choices the app sets at run time with `Widgets.setParameterOptions`. */
  | (ParameterBase<Name> & { type: 'dynamic' })

type ParameterValue<P> = P extends { type: 'number' }
  ? number
  : P extends { type: 'boolean' }
    ? boolean
    : P extends { type: 'enum'; options: ReadonlyArray<{ value: infer V }> }
      ? V
      : string

/** The values of a widget's parameters. A parameter without a default may be unset. */
export type WidgetConfiguration<P extends ReadonlyArray<WidgetParameter>> = {
  [Parameter in P[number] as Parameter['name']]: Parameter extends { default: string | number | boolean } ? ParameterValue<Parameter> : ParameterValue<Parameter> | undefined
}

/** The context a widget renders in, with its configuration typed from its parameters. */
export type WidgetRenderContext<P extends ReadonlyArray<WidgetParameter>> = Omit<WidgetContext, 'configuration'> & {
  configuration: WidgetConfiguration<P>
}

export interface WidgetDefinition<T, P extends ReadonlyArray<WidgetParameter> = []> {
  /** A stable identifier. Changing it removes the widget from home screens. */
  kind: string
  displayName: LocalizedString
  description: LocalizedString
  families: ReadonlyArray<WidgetFamily>
  background?: WidgetColor
  /** Settings the user edits with Edit Widget, on iOS 17 and later. Earlier versions use the defaults. */
  parameters?: P
  /** Data for the redacted placeholder and the gallery. Must not need I/O. */
  placeholder: T
  timeline(context: WidgetRenderContext<P>): Timeline<T> | Promise<Timeline<T>>
  render(data: T, context: WidgetRenderContext<P>): JSXElement
  /**
   * What the widget's `Button`s and `Toggle`s do, by the name they pass as `action`. They run in the
   * widget extension, usually to update data with `Widgets.setData`, and then the widget reloads.
   */
  actions?: Readonly<Record<string, WidgetActionHandler>>
}

/** Runs a widget action. It has 10 seconds. */
export type WidgetActionHandler = (event: { payload: unknown; value: boolean | undefined }) => void | Promise<void>

/** A widget with its data type erased, so a bundle can hold widgets with different data. */
export interface Widget {
  kind: string
  displayName: LocalizedString
  description: LocalizedString
  families: ReadonlyArray<WidgetFamily>
  background: WidgetColor | undefined
  placeholder(context: WidgetContext): SwiftUITree
  timeline(context: WidgetContext): Promise<WidgetTimeline>
  /** The timeline as elements, before a platform turns them into native views. Android renders these. */
  describe(context: WidgetContext): Promise<DescribedTimeline>
  /** The placeholder as an element. */
  describePlaceholder(context: WidgetContext): JSXElement
  /** Runs an action, as the JSON its control encoded. */
  perform(action: string, value: boolean | undefined): Promise<void>
}

/** A timeline whose entries are still elements. */
export interface DescribedTimeline {
  entries: Array<{ date: number; element: JSXElement; url: string | undefined }>
  reloadPolicy: WidgetTimeline['reloadPolicy']
  reloadDate: number | undefined
}

function render(element: JSXElement): SwiftUITree {
  return createSwiftUITree(element)
}

const maxRecommendedEntries = 30

function parameterValue(parameter: WidgetParameter, raw: string | undefined): string | number | boolean | undefined {
  if (parameter.type === 'dynamic') return raw
  if (raw === undefined) return parameter.default
  if (parameter.type === 'number') {
    if (raw.trim() === '') return parameter.default
    const value = Number(raw)
    if (Number.isFinite(value)) return value
    return parameter.default
  }
  if (parameter.type === 'boolean') return raw === 'true'
  if (parameter.type === 'enum' && parameter.options.some((option) => option.value === raw) === false) return parameter.default
  return raw
}

/** Converts the strings WidgetKit passes into the declared types, filling in defaults. */
function configure<P extends ReadonlyArray<WidgetParameter>>(parameters: P | undefined, context: WidgetContext): WidgetRenderContext<P> {
  const configuration: Record<string, string | number | boolean | undefined> = {}
  for (const parameter of parameters ?? []) {
    configuration[parameter.name] = parameterValue(parameter, context.configuration[parameter.name])
  }
  return { family: context.family, size: context.size, isPreview: context.isPreview, configuration: toConfiguration<P>(configuration, parameters) }
}

// Validates every declared parameter against its schema before narrowing to the mapped configuration type.
function isConfiguration<P extends ReadonlyArray<WidgetParameter>>(
  value: Record<string, unknown>,
  parameters: P | undefined,
): value is WidgetConfiguration<P> {
  for (const parameter of parameters ?? []) {
    const entry = value[parameter.name]
    if (entry === undefined) continue
    if (parameter.type === 'number') {
      if (typeof entry !== 'number' || Number.isFinite(entry) === false) return false
    } else if (parameter.type === 'boolean') {
      if (typeof entry !== 'boolean') return false
    } else if (parameter.type === 'enum') {
      if (typeof entry !== 'string' || parameter.options.some((option) => option.value === entry) === false) return false
    } else {
      if (typeof entry !== 'string') return false
    }
  }
  return true
}

function toConfiguration<P extends ReadonlyArray<WidgetParameter>>(
  value: Record<string, unknown>,
  parameters: P | undefined,
): WidgetConfiguration<P> {
  if (isConfiguration<P>(value, parameters)) return value
  throw new Error('Widget configuration did not match the declared parameter types.')
}

/** Declares a widget. `nitro-ui prepare` reads the metadata, and the extension's JavaScript serves it. */
export function defineWidget<T, const P extends ReadonlyArray<WidgetParameter> = []>(definition: WidgetDefinition<T, P>): Widget {
  return {
    kind: definition.kind,
    displayName: definition.displayName,
    description: definition.description,
    families: definition.families,
    background: definition.background,
    async perform(json, value) {
      const action = decodeAction(json)
      const handler = definition.actions?.[action.name]
      // The app may handle the action alone, through Widgets.addActionListener.
      if (handler === undefined) return
      await handler({ payload: action.payload, value: value })
    },
    describePlaceholder(widgetContext) {
      return definition.render(definition.placeholder, configure(definition.parameters, widgetContext))
    },
    placeholder(widgetContext) {
      return render(this.describePlaceholder(widgetContext))
    },
    async describe(widgetContext) {
      const context = configure(definition.parameters, widgetContext)
      const timeline = await definition.timeline(context)
      // Every entry is rendered up front and kept in the extension's small memory budget.
      if (__DEV__ && timeline.entries.length > maxRecommendedEntries) {
        console.warn(`The ${definition.kind} timeline has ${timeline.entries.length} entries. Each one is rendered ahead of time, so keep timelines under ${maxRecommendedEntries} entries and refresh more often instead.`)
      }
      const entries = timeline.entries.map((entry) => {
        let url: string | undefined
        if (entry.url !== undefined) {
          url = absoluteURL(entry.url, `The ${definition.kind} timeline`, 'entry URL')
        }
        return {
          date: entry.date.getTime(),
          element: definition.render(entry.data, context),
          url: url,
        }
      })
      if (timeline.refresh instanceof Date) {
        return { entries: entries, reloadPolicy: 'after', reloadDate: timeline.refresh.getTime() }
      }
      return { entries: entries, reloadPolicy: timeline.refresh, reloadDate: undefined }
    },
    async timeline(widgetContext) {
      const described = await this.describe(widgetContext)
      const entries = described.entries.map((entry) => ({ date: entry.date, view: render(entry.element), url: entry.url }))
      return { entries: entries, reloadPolicy: described.reloadPolicy, reloadDate: described.reloadDate }
    },
  }
}
