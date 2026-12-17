import { createSwiftUITree, type SwiftUITree } from 'nitro-ui-swiftui'
import type { WidgetColor, WidgetGradient } from './components'
import type {} from 'nitro-ui-runtime/core'
import type { JSXElement } from './jsx-runtime'
import { decodeAction } from './actions'
import { absoluteURL } from './urls'
import type { WidgetContext, WidgetEntryRelevance, WidgetFamily, WidgetTimeline } from './specs/WidgetProvider.nitro'

export interface TimelineEntry<T> {
  date: Date
  data: T
  /**
   * The URL the app opens when the widget is tapped while this entry shows, such as `myapp://events/42`,
   * or a path such as `/events/42` when app.json sets `scheme`. Without one, a tap opens the app.
   */
  url?: string
  /** Hints to Smart Stacks how relevant this entry is and for how long (in seconds). */
  relevance?: WidgetEntryRelevance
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

/** A structured multi-field entity option set with `Widgets.setEntityOptions`. */
export interface WidgetEntityOption {
  id: string
  title: string
  subtitle?: string
  /** Optional SF Symbol name shown alongside the option in iOS Edit Widget. */
  image?: string
  /** Additional structured fields passed back to the widget in `context.configuration`. */
  fields?: Readonly<Record<string, string | number | boolean>>
}

/** A contact chosen with an iOS system contact (`IntentPerson`) parameter picker. */
export interface WidgetContactValue {
  displayName: string
  handle?: string
  contactIdentifier?: string
}

/** A location chosen with an iOS system location (`CLPlacemark`) parameter picker. */
export interface WidgetLocationValue {
  name?: string
  locality?: string
  country?: string
  latitude?: number
  longitude?: number
}

/** A file chosen with an iOS system file (`IntentFile`) parameter picker. */
export interface WidgetFileValue {
  filename: string
  url?: string
  mimeType?: string
  uti?: string
}

/**
 * A setting the user edits with Edit Widget, on iOS 17 and later. `nitro-ui prepare` reads parameters
 * from the source, so write them as a literal array in `defineWidget`.
 */
export type WidgetParameter<Name extends string = string> =
  | (ParameterBase<Name> & { type: 'string'; default?: string })
  | (ParameterBase<Name> & { type: 'number'; default?: number })
  | (ParameterBase<Name> & { type: 'boolean'; default?: boolean })
  | (ParameterBase<Name> & { type: 'date'; default?: string })
  | (ParameterBase<Name> & { type: 'url'; default?: string })
  | (ParameterBase<Name> & { type: 'enum'; options: ReadonlyArray<{ value: string; title: LocalizedString }>; default?: string })
  | (ParameterBase<Name> & { type: 'enumArray'; options: ReadonlyArray<{ value: string; title: LocalizedString }>; default?: ReadonlyArray<string> })
  /** Choices the app sets at run time with `Widgets.setParameterOptions`. */
  | (ParameterBase<Name> & { type: 'dynamic' })
  /** Structured multi-field choices set with `Widgets.setEntityOptions` (title, subtitle, icon, and custom fields). */
  | (ParameterBase<Name> & { type: 'entity' })
  /** System contact picker (`IntentPerson` on iOS). */
  | (ParameterBase<Name> & { type: 'contact' })
  /** System location picker (`CLPlacemark` on iOS). */
  | (ParameterBase<Name> & { type: 'location' })
  /** System file picker (`IntentFile` on iOS). */
  | (ParameterBase<Name> & { type: 'file' })

type ParameterValue<P> = P extends { type: 'number' }
  ? number
  : P extends { type: 'boolean' }
    ? boolean
    : P extends { type: 'date' }
      ? Date
      : P extends { type: 'entity' }
        ? WidgetEntityOption
        : P extends { type: 'contact' }
          ? WidgetContactValue
          : P extends { type: 'location' }
            ? WidgetLocationValue
            : P extends { type: 'file' }
              ? WidgetFileValue
              : P extends { type: 'enum'; options: ReadonlyArray<{ value: infer V }> }
                ? V
                : P extends { type: 'enumArray'; options: ReadonlyArray<{ value: infer V }> }
                  ? ReadonlyArray<V>
                  : string

/** The values of a widget's parameters. A parameter without a default may be unset. */
export type WidgetConfiguration<P extends ReadonlyArray<WidgetParameter>> = {
  [Parameter in P[number] as Parameter['name']]: Parameter extends { default: string | number | boolean | ReadonlyArray<string> }
    ? ParameterValue<Parameter>
    : ParameterValue<Parameter> | undefined
}

/** A suggested configuration shown in the iOS 17+ Smart Stack recommendation picker. */
export interface WidgetRecommendation {
  description: LocalizedString
  configuration: Readonly<Record<string, string | number | boolean | ReadonlyArray<string>>>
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
  /** Gradient container background rendered behind the widget content. */
  backgroundGradient?: WidgetGradient
  /** Opts out of default WidgetKit content margins on iOS 17+ for full-bleed layouts. */
  contentMarginsDisabled?: boolean
  /** Set `false` to keep the container background in StandBy and tinted/vibrant contexts (iOS 17+). */
  containerBackgroundRemovable?: boolean
  /** Enables iOS 26+ WidgetKit push token updates for this widget. */
  push?: boolean
  /** Settings the user edits with Edit Widget, on iOS 17 and later. Earlier versions use the defaults. */
  parameters?: P
  /** Pre-configured suggestions shown by iOS 17+ Smart Stacks. */
  recommendations?: ReadonlyArray<WidgetRecommendation>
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
  backgroundGradient: WidgetGradient | undefined
  contentMarginsDisabled: boolean
  containerBackgroundRemovable: boolean
  parameters: ReadonlyArray<WidgetParameter>
  recommendations: ReadonlyArray<WidgetRecommendation>
  placeholder(context: WidgetContext): SwiftUITree
  timeline(context: WidgetContext): Promise<WidgetTimeline>
  /** Renders a cached timeline entry synchronously with live host environment (`View.body` on iOS). */
  renderEntry(entryId: string, context: WidgetContext): SwiftUITree | undefined
  /** Keeps a renderer for `renderEntry`, and returns the entry ID that selects it. */
  cacheEntryRenderer(render: (context: WidgetContext) => SwiftUITree): string
  /** Produces timeline entries whose views can be rendered on demand for multiple environments (e.g. light and dark). */
  describeEntries(context: WidgetContext): Promise<DescribedEntriesTimeline>
  /** The timeline as elements, before a platform turns them into native views. Android renders these. */
  describe(context: WidgetContext): Promise<DescribedTimeline>
  /** The placeholder as an element. */
  describePlaceholder(context: WidgetContext): JSXElement
  /** Runs an action, as the JSON its control encoded. */
  perform(action: string, value: boolean | undefined): Promise<void>
}

/** A timeline entry whose view can be rendered synchronously for any target `WidgetContext`. */
export interface DescribedTimelineEntry {
  date: number
  url: string | undefined
  relevance: WidgetEntryRelevance | undefined
  render(context: WidgetContext): JSXElement
}

/** A timeline whose entries retain their data closures so views can be rendered per environment without re-running `timeline`. */
export interface DescribedEntriesTimeline {
  entries: Array<DescribedTimelineEntry>
  reloadPolicy: WidgetTimeline['reloadPolicy']
  reloadDate: number | undefined
}

/** A timeline whose entries are still elements. */
export interface DescribedTimeline {
  entries: Array<{ date: number; element: JSXElement; url: string | undefined; relevance: WidgetEntryRelevance | undefined }>
  reloadPolicy: WidgetTimeline['reloadPolicy']
  reloadDate: number | undefined
}

function render(element: JSXElement): SwiftUITree {
  return createSwiftUITree(element)
}

const maxRecommendedEntries = 30

function parseDateValue(raw: string | undefined): Date | undefined {
  if (raw === undefined || raw.trim() === '') return undefined
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return undefined
  return parsed
}

function parseEnumArray(raw: string | undefined, valid: ReadonlyArray<{ value: string }>): ReadonlyArray<string> | undefined {
  if (raw === undefined || raw.trim() === '') return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (Array.isArray(parsed) === false) return undefined
  const allowed = new Set(valid.map((option) => option.value))
  const items: string[] = []
  for (const item of parsed) {
    if (typeof item === 'string' && allowed.has(item)) items.push(item)
  }
  return items
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Array.isArray(value) === false
}

function parseJsonObject(raw: string | undefined): Record<string, unknown> | undefined {
  if (raw === undefined || raw.trim() === '') return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (isPlainObject(parsed)) return parsed
  return undefined
}

function parseEntityValue(raw: string | undefined): WidgetEntityOption | undefined {
  const object = parseJsonObject(raw)
  if (object === undefined) return undefined
  const id = typeof object.id === 'string' ? object.id : typeof object.value === 'string' ? object.value : undefined
  const title = typeof object.title === 'string' ? object.title : undefined
  if (id === undefined || title === undefined) return undefined
  const result: WidgetEntityOption = { id: id, title: title }
  if (typeof object.subtitle === 'string') result.subtitle = object.subtitle
  if (typeof object.image === 'string') result.image = object.image
  if (isPlainObject(object.fields)) {
    const fields: Record<string, string | number | boolean> = {}
    for (const [key, entry] of Object.entries(object.fields)) {
      if (typeof entry === 'string' || typeof entry === 'boolean' || (typeof entry === 'number' && Number.isFinite(entry))) {
        fields[key] = entry
      }
    }
    result.fields = fields
  }
  return result
}

function parseContactValue(raw: string | undefined): WidgetContactValue | undefined {
  const object = parseJsonObject(raw)
  if (object === undefined) return undefined
  const displayName = typeof object.displayName === 'string' ? object.displayName : undefined
  if (displayName === undefined) return undefined
  const result: WidgetContactValue = { displayName: displayName }
  if (typeof object.handle === 'string') result.handle = object.handle
  if (typeof object.contactIdentifier === 'string') result.contactIdentifier = object.contactIdentifier
  return result
}

function parseLocationValue(raw: string | undefined): WidgetLocationValue | undefined {
  const object = parseJsonObject(raw)
  if (object === undefined) return undefined
  const result: WidgetLocationValue = {}
  if (typeof object.name === 'string') result.name = object.name
  if (typeof object.locality === 'string') result.locality = object.locality
  if (typeof object.country === 'string') result.country = object.country
  if (typeof object.latitude === 'number' && Number.isFinite(object.latitude)) result.latitude = object.latitude
  if (typeof object.longitude === 'number' && Number.isFinite(object.longitude)) result.longitude = object.longitude
  return result
}

function parseFileValue(raw: string | undefined): WidgetFileValue | undefined {
  const object = parseJsonObject(raw)
  if (object === undefined) return undefined
  const filename = typeof object.filename === 'string' ? object.filename : undefined
  if (filename === undefined) return undefined
  const result: WidgetFileValue = { filename: filename }
  if (typeof object.url === 'string') result.url = object.url
  if (typeof object.mimeType === 'string') result.mimeType = object.mimeType
  if (typeof object.uti === 'string') result.uti = object.uti
  return result
}

type ParsedParameterValue =
  | string
  | number
  | boolean
  | Date
  | ReadonlyArray<string>
  | WidgetEntityOption
  | WidgetContactValue
  | WidgetLocationValue
  | WidgetFileValue
  | undefined

function parameterValue(parameter: WidgetParameter, raw: string | undefined): ParsedParameterValue {
  if (parameter.type === 'dynamic') return raw
  if (parameter.type === 'entity') return parseEntityValue(raw)
  if (parameter.type === 'contact') return parseContactValue(raw)
  if (parameter.type === 'location') return parseLocationValue(raw)
  if (parameter.type === 'file') return parseFileValue(raw)
  if (parameter.type === 'date') {
    const parsed = parseDateValue(raw)
    if (parsed !== undefined) return parsed
    return parseDateValue(parameter.default)
  }
  if (parameter.type === 'enumArray') {
    const parsed = parseEnumArray(raw, parameter.options)
    if (parsed !== undefined) return parsed
    return parameter.default
  }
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

/** Converts raw string parameters from native intents into typed values using the declared schema. */
export function resolveConfiguration<P extends ReadonlyArray<WidgetParameter>>(
  parameters: P | undefined,
  raw: Readonly<Record<string, string>>,
): WidgetConfiguration<P> {
  const configuration: Record<string, ParsedParameterValue> = {}
  for (const parameter of parameters ?? []) {
    configuration[parameter.name] = parameterValue(parameter, raw[parameter.name])
  }
  return toConfiguration<P>(configuration, parameters)
}

/** Converts the strings WidgetKit passes into the declared types, filling in defaults. */
function configure<P extends ReadonlyArray<WidgetParameter>>(parameters: P | undefined, context: WidgetContext): WidgetRenderContext<P> {
  return {
    family: context.family,
    size: context.size,
    isPreview: context.isPreview,
    colorScheme: context.colorScheme,
    renderingMode: context.renderingMode,
    showsContainerBackground: context.showsContainerBackground,
    layoutDirection: context.layoutDirection,
    locale: context.locale,
    timeZone: context.timeZone,
    uses24HourClock: context.uses24HourClock,
    configuration: resolveConfiguration(parameters, context.configuration),
  }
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
    } else if (parameter.type === 'date') {
      if ((entry instanceof Date) === false || Number.isNaN(entry.getTime())) return false
    } else if (parameter.type === 'entity') {
      if (isPlainObject(entry) === false || typeof entry.id !== 'string' || typeof entry.title !== 'string') return false
    } else if (parameter.type === 'contact') {
      if (isPlainObject(entry) === false || typeof entry.displayName !== 'string') return false
    } else if (parameter.type === 'location') {
      if (isPlainObject(entry) === false) return false
    } else if (parameter.type === 'file') {
      if (isPlainObject(entry) === false || typeof entry.filename !== 'string') return false
    } else if (parameter.type === 'enum') {
      if (typeof entry !== 'string' || parameter.options.some((option) => option.value === entry) === false) return false
    } else if (parameter.type === 'enumArray') {
      if (Array.isArray(entry) === false) return false
      const allowed = new Set(parameter.options.map((option) => option.value))
      for (const item of entry) {
        if (typeof item !== 'string' || allowed.has(item) === false) return false
      }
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

const maxCachedEntryRenderers = 128

/** Declares a widget. `nitro-ui prepare` reads the metadata, and the extension's JavaScript serves it. */
export function defineWidget<T, const P extends ReadonlyArray<WidgetParameter> = []>(definition: WidgetDefinition<T, P>): Widget {
  const entryRenderers = new Map<string, (context: WidgetContext) => SwiftUITree>()
  let nextEntrySequence = 0

  function cacheEntryRenderer(renderFn: (context: WidgetContext) => SwiftUITree): string {
    nextEntrySequence += 1
    const id = `${definition.kind}:${nextEntrySequence}`
    entryRenderers.set(id, renderFn)
    if (entryRenderers.size > maxCachedEntryRenderers) {
      const oldest = entryRenderers.keys().next().value
      if (oldest !== undefined) entryRenderers.delete(oldest)
    }
    return id
  }

  return {
    kind: definition.kind,
    displayName: definition.displayName,
    description: definition.description,
    families: definition.families,
    background: definition.background,
    backgroundGradient: definition.backgroundGradient,
    contentMarginsDisabled: definition.contentMarginsDisabled ?? false,
    containerBackgroundRemovable: definition.containerBackgroundRemovable ?? true,
    parameters: definition.parameters ?? [],
    recommendations: definition.recommendations ?? [],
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
    cacheEntryRenderer: cacheEntryRenderer,
    renderEntry(entryId, widgetContext) {
      const renderFn = entryRenderers.get(entryId)
      if (renderFn === undefined) return undefined
      return renderFn(widgetContext)
    },
    async describeEntries(widgetContext) {
      const context = configure(definition.parameters, widgetContext)
      const timeline = await definition.timeline(context)
      if (__DEV__ && timeline.entries.length > maxRecommendedEntries) {
        console.warn(`The ${definition.kind} timeline has ${timeline.entries.length} entries. Keep timelines under ${maxRecommendedEntries} entries and refresh more often instead.`)
      }
      const entries = timeline.entries.map((entry) => {
        let url: string | undefined
        if (entry.url !== undefined) {
          url = absoluteURL(entry.url, `The ${definition.kind} timeline`, 'entry URL')
        }
        return {
          date: entry.date.getTime(),
          url: url,
          relevance: entry.relevance,
          render: (renderContext: WidgetContext) => definition.render(entry.data, configure(definition.parameters, renderContext)),
        }
      })
      if (timeline.refresh instanceof Date) {
        return { entries: entries, reloadPolicy: 'after', reloadDate: timeline.refresh.getTime() }
      }
      return { entries: entries, reloadPolicy: timeline.refresh, reloadDate: undefined }
    },
    async describe(widgetContext) {
      const described = await this.describeEntries(widgetContext)
      return {
        entries: described.entries.map((entry) => ({
          date: entry.date,
          element: entry.render(widgetContext),
          url: entry.url,
          relevance: entry.relevance,
        })),
        reloadPolicy: described.reloadPolicy,
        reloadDate: described.reloadDate,
      }
    },
    async timeline(widgetContext) {
      const described = await this.describeEntries(widgetContext)
      const entries = described.entries.map((entry) => ({
        date: entry.date,
        entryId: cacheEntryRenderer((renderContext) => render(entry.render(renderContext))),
        url: entry.url,
        relevance: entry.relevance,
      }))
      return { entries: entries, reloadPolicy: described.reloadPolicy, reloadDate: described.reloadDate }
    },
  }
}
