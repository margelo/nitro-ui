import { Platform } from 'nitro-ui-core'
import { createSwiftUITree, flattenTree, serializeSwiftUIColor } from 'nitro-ui-swiftui'
import { decodeAction } from './actions'
import type { LocalizedString, Widget, WidgetParameter, WidgetRecommendation } from './defineWidget'
import { AndroidWidgetPreview, type AndroidWidgetPreviewRenderResult } from './specs/AndroidWidgetPreview.nitro'
import { IOSWidgetPreview, type IOSWidgetPreviewRenderResult, type WidgetPreviewMode } from './specs/IOSWidgetPreview.nitro'
import type {
  WidgetColorScheme,
  WidgetContext,
  WidgetFamily,
  WidgetLayoutDirection,
  WidgetRenderingMode,
  WidgetSize,
} from './specs/WidgetProvider.nitro'
import { configureURLScheme, configuredURLScheme } from './urls'

const iosSizes: Record<WidgetFamily, WidgetSize> = {
  small: { width: 158, height: 158 },
  medium: { width: 338, height: 158 },
  large: { width: 338, height: 354 },
  extraLarge: { width: 715, height: 354 },
  accessoryCircular: { width: 72, height: 72 },
  accessoryRectangular: { width: 160, height: 72 },
  accessoryInline: { width: 234, height: 26 },
}

const androidSizes: Record<WidgetFamily, WidgetSize> = {
  small: { width: 150, height: 150 },
  medium: { width: 320, height: 150 },
  large: { width: 320, height: 320 },
  extraLarge: { width: 420, height: 320 },
  accessoryCircular: { width: 72, height: 72 },
  accessoryRectangular: { width: 160, height: 72 },
  accessoryInline: { width: 234, height: 26 },
}

const validFamilies = new Set<string>([
  'small',
  'medium',
  'large',
  'extraLarge',
  'accessoryCircular',
  'accessoryRectangular',
  'accessoryInline',
])

function isWidgetFamily(value: string): value is WidgetFamily {
  return validFamilies.has(value)
}

function isColorScheme(value: string): value is WidgetColorScheme {
  return value === 'light' || value === 'dark'
}

function isPreviewMode(value: string): value is WidgetPreviewMode {
  return value === 'timeline' || value === 'placeholder'
}

function resolveLocalized(value: LocalizedString): string {
  if (typeof value === 'string') return value
  const english = Object.entries(value).find(([locale]) => locale === 'en' || locale.startsWith('en-') || locale.startsWith('en_'))
  return english?.[1] ?? Object.values(value)[0] ?? ''
}

function serializeDefaultValue(parameter: WidgetParameter): string | undefined {
  if (parameter.type === 'dynamic' || parameter.type === 'entity' || parameter.type === 'contact' || parameter.type === 'location' || parameter.type === 'file') {
    return undefined
  }
  if (parameter.default === undefined) return undefined
  if (parameter.type === 'enumArray') return JSON.stringify(parameter.default)
  if (parameter.type === 'boolean') return parameter.default ? 'true' : 'false'
  return String(parameter.default)
}

function serializeParameter(kind: string, parameter: WidgetParameter) {
  let options: Array<{ value: string; title: string }> | undefined
  if (parameter.type === 'enum' || parameter.type === 'enumArray') {
    options = parameter.options.map((option) => ({
      value: option.value,
      title: resolveLocalized(option.title),
    }))
  } else if (parameter.type === 'dynamic' || parameter.type === 'entity') {
    const dynamicOptions = globalThis.__nitroUIWidgetParameterOptions?.[kind]?.[parameter.name]
    if (dynamicOptions !== undefined && dynamicOptions.length > 0) {
      options = dynamicOptions.map((option) => ({ value: option.value, title: option.title }))
    }
  }
  return {
    name: parameter.name,
    title: resolveLocalized(parameter.title),
    type: parameter.type,
    defaultValue: serializeDefaultValue(parameter),
    options: options,
  }
}

function serializeRecommendation(recommendation: WidgetRecommendation) {
  const configuration: Record<string, string> = {}
  for (const [key, value] of Object.entries(recommendation.configuration)) {
    if (Array.isArray(value)) {
      configuration[key] = JSON.stringify(value)
    } else if (typeof value === 'boolean') {
      configuration[key] = value ? 'true' : 'false'
    } else {
      configuration[key] = String(value)
    }
  }
  return {
    description: resolveLocalized(recommendation.description),
    configuration: configuration,
  }
}

function serializeWidgets(widgets: ReadonlyArray<Widget>): string {
  return JSON.stringify(
    widgets.map((widget) => ({
      kind: widget.kind,
      displayName: resolveLocalized(widget.displayName),
      description: resolveLocalized(widget.description),
      families: widget.families,
      background: widget.background === undefined ? undefined : serializeSwiftUIColor(widget.background),
      backgroundGradient:
        widget.backgroundGradient === undefined
          ? undefined
          : {
              kind: widget.backgroundGradient.kind,
              direction: widget.backgroundGradient.direction,
              colors: widget.backgroundGradient.colors.map(serializeSwiftUIColor),
              stops: widget.backgroundGradient.stops === undefined ? undefined : [...widget.backgroundGradient.stops],
            },
      contentMarginsDisabled: widget.contentMarginsDisabled,
      containerBackgroundRemovable: widget.containerBackgroundRemovable,
      parameters: widget.parameters.map((parameter) => serializeParameter(widget.kind, parameter)),
      recommendations: widget.recommendations.map(serializeRecommendation),
    })),
  )
}

function parseConfiguration(json: string): Record<string, string> {
  if (json.trim() === '') return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'string') result[key] = value
  }
  return result
}

interface PreviewEnvironment {
  renderingMode: WidgetRenderingMode
  showsContainerBackground: boolean
  layoutDirection: WidgetLayoutDirection
  locale: string
  timeZone: string | undefined
  uses24HourClock: boolean | undefined
}

function parseEnvironment(json: string): PreviewEnvironment {
  let renderingMode: WidgetRenderingMode = 'fullColor'
  let showsContainerBackground = true
  let layoutDirection: WidgetLayoutDirection = 'ltr'
  let locale = 'en-US'
  let timeZone: string | undefined
  let uses24HourClock: boolean | undefined
  if (json.trim() !== '') {
    let parsed: unknown
    try {
      parsed = JSON.parse(json)
    } catch {
      parsed = undefined
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const rawMode: unknown = Reflect.get(parsed, 'renderingMode')
      if (rawMode === 'fullColor' || rawMode === 'accented' || rawMode === 'vibrant') {
        renderingMode = rawMode
      }
      const rawBg: unknown = Reflect.get(parsed, 'showsContainerBackground')
      if (typeof rawBg === 'boolean') showsContainerBackground = rawBg
      const rawDir: unknown = Reflect.get(parsed, 'layoutDirection')
      if (rawDir === 'ltr' || rawDir === 'rtl') layoutDirection = rawDir
      const rawLocale: unknown = Reflect.get(parsed, 'locale')
      if (typeof rawLocale === 'string' && rawLocale.length > 0) locale = rawLocale
      const rawTz: unknown = Reflect.get(parsed, 'timeZone')
      if (typeof rawTz === 'string' && rawTz.length > 0) timeZone = rawTz
      const raw24: unknown = Reflect.get(parsed, 'uses24HourClock')
      if (typeof raw24 === 'boolean') uses24HourClock = raw24
    }
  }
  return {
    renderingMode: renderingMode,
    showsContainerBackground: showsContainerBackground,
    layoutDirection: layoutDirection,
    locale: locale,
    timeZone: timeZone,
    uses24HourClock: uses24HourClock,
  }
}

let registeredWidgets = new Map<string, Widget>()
let orderedWidgets: ReadonlyArray<Widget> = []

function buildContext(
  family: WidgetFamily,
  colorScheme: WidgetColorScheme,
  configurationJson: string,
  environmentJson: string,
  platform: 'ios' | 'android',
): WidgetContext {
  const sizes = platform === 'ios' ? iosSizes : androidSizes
  const environment = parseEnvironment(environmentJson)
  return {
    family: family,
    size: sizes[family],
    isPreview: true,
    colorScheme: colorScheme,
    renderingMode: environment.renderingMode,
    showsContainerBackground: environment.showsContainerBackground,
    layoutDirection: environment.layoutDirection,
    locale: environment.locale,
    timeZone: environment.timeZone,
    uses24HourClock: environment.uses24HourClock,
    configuration: parseConfiguration(configurationJson),
  }
}

async function renderIOSWidget(
  kind: string,
  family: WidgetFamily,
  mode: WidgetPreviewMode,
  colorScheme: WidgetColorScheme,
  entryIndex: number,
  configurationJson: string,
  environmentJson: string,
): Promise<IOSWidgetPreviewRenderResult> {
  const widget = registeredWidgets.get(kind)
  if (widget === undefined) {
    return { redacted: true, entryCount: 0, error: `Unknown widget "${kind}".` }
  }
  const context = buildContext(family, colorScheme, configurationJson, environmentJson, 'ios')
  if (mode === 'placeholder') {
    try {
      return { tree: widget.placeholder(context), redacted: true, entryCount: 1 }
    } catch (error) {
      return { redacted: true, entryCount: 0, error: error instanceof Error ? error.message : String(error) }
    }
  }
  try {
    const timeline = await widget.describeEntries(context)
    const count = timeline.entries.length
    if (count === 0) {
      return { tree: widget.placeholder(context), redacted: true, entryCount: 0 }
    }
    const clamped = Math.max(0, Math.min(Math.trunc(entryIndex), count - 1))
    const entry = timeline.entries[clamped]
    if (entry === undefined) {
      return { tree: widget.placeholder(context), redacted: true, entryCount: count }
    }
    return {
      tree: createSwiftUITree(entry.render(context)),
      redacted: false,
      url: entry.url,
      date: entry.date,
      entryCount: count,
      relevanceScore: entry.relevance?.score,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    try {
      return { tree: widget.placeholder(context), redacted: true, entryCount: 0, error: message }
    } catch {
      return { redacted: true, entryCount: 0, error: message }
    }
  }
}

async function renderAndroidWidget(
  kind: string,
  rawFamily: string,
  rawMode: string,
  rawColorScheme: string,
  entryIndex: number,
  configurationJson: string,
  environmentJson: string,
): Promise<AndroidWidgetPreviewRenderResult> {
  const widget = registeredWidgets.get(kind)
  if (widget === undefined) {
    return { redacted: true, entryCount: 0, error: `Unknown widget "${kind}".` }
  }
  const family: WidgetFamily = isWidgetFamily(rawFamily) ? rawFamily : widget.families[0] ?? 'small'
  const mode: WidgetPreviewMode = isPreviewMode(rawMode) ? rawMode : 'timeline'
  const colorScheme: WidgetColorScheme = isColorScheme(rawColorScheme) ? rawColorScheme : 'light'
  const context = buildContext(family, colorScheme, configurationJson, environmentJson, 'android')
  if (mode === 'placeholder') {
    try {
      const element = widget.describePlaceholder(context)
      return { treeJson: JSON.stringify(flattenTree(element)), redacted: true, entryCount: 1 }
    } catch (error) {
      return { redacted: true, entryCount: 0, error: error instanceof Error ? error.message : String(error) }
    }
  }
  try {
    const timeline = await widget.describe(context)
    const count = timeline.entries.length
    if (count === 0) {
      const element = widget.describePlaceholder(context)
      return { treeJson: JSON.stringify(flattenTree(element)), redacted: true, entryCount: 0 }
    }
    const clamped = Math.max(0, Math.min(Math.trunc(entryIndex), count - 1))
    const entry = timeline.entries[clamped]
    if (entry === undefined) {
      const element = widget.describePlaceholder(context)
      return { treeJson: JSON.stringify(flattenTree(element)), redacted: true, entryCount: count }
    }
    return {
      treeJson: JSON.stringify(flattenTree(entry.element)),
      redacted: false,
      url: entry.url,
      date: entry.date,
      entryCount: count,
      relevanceScore: entry.relevance?.score,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    try {
      const element = widget.describePlaceholder(context)
      return { treeJson: JSON.stringify(flattenTree(element)), redacted: true, entryCount: 0, error: message }
    } catch {
      return { redacted: true, entryCount: 0, error: message }
    }
  }
}

async function performPreviewAction(kind: string, encodedAction: string, value: boolean | undefined): Promise<string> {
  const widget = registeredWidgets.get(kind)
  let actionName = encodedAction
  let payload: unknown
  try {
    const decoded = decodeAction(encodedAction)
    actionName = decoded.name
    payload = decoded.payload
  } catch {
    // Keep raw encodedAction if decoding fails.
  }
  if (widget === undefined) {
    return JSON.stringify({ ok: false, name: actionName, error: `Unknown widget "${kind}".` })
  }
  try {
    await widget.perform(encodedAction, value)
    globalThis.__nitroUIWidgetDispatchAction?.({
      kind: kind,
      name: actionName,
      payload: payload,
      value: value,
      encodedAction: encodedAction,
    })
    return JSON.stringify({ ok: true, name: actionName, payload: payload, value: value })
  } catch (error) {
    return JSON.stringify({
      ok: false,
      name: actionName,
      payload: payload,
      value: value,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

function openPreviewSheet(): void {
  const catalogJson = serializeWidgets(orderedWidgets)
  if (Platform.OS === 'ios') {
    IOSWidgetPreview.open(catalogJson, renderIOSWidget, performPreviewAction, () => {})
  } else if (Platform.OS === 'android') {
    AndroidWidgetPreview.open(catalogJson, renderAndroidWidget, performPreviewAction, () => {})
  }
}

function closePreviewSheet(): void {
  if (Platform.OS === 'ios') IOSWidgetPreview.close()
  else if (Platform.OS === 'android') AndroidWidgetPreview.close()
}

function isPreviewSheetOpen(): boolean {
  if (Platform.OS === 'ios') return IOSWidgetPreview.isOpen()
  if (Platform.OS === 'android') return AndroidWidgetPreview.isOpen()
  return false
}

declare global {
  var __nitroUIWidgetPreviewOpen: (() => void) | undefined
  var __nitroUIWidgetPreviewClose: (() => void) | undefined
  var __nitroUIWidgetPreviewIsOpen: (() => boolean) | undefined
}

/**
 * Registers all widgets discovered in the app's `widgets/` folder with the dev menu's fullscreen
 * interactive Widget Preview sheet. Called automatically by the dev server's `/widgets-preview.js` bundle.
 */
export function registerWidgetPreview(widgets: ReadonlyArray<Widget>, options: { scheme?: string } = {}): void {
  if (options.scheme !== undefined) {
    configureURLScheme(options.scheme)
  } else if (configuredURLScheme() === undefined) {
    configureURLScheme('widget-preview')
  }
  orderedWidgets = widgets
  registeredWidgets = new Map(widgets.map((widget) => [widget.kind, widget]))
  globalThis.__nitroUIWidgetPreviewOpen = openPreviewSheet
  globalThis.__nitroUIWidgetPreviewClose = closePreviewSheet
  globalThis.__nitroUIWidgetPreviewIsOpen = isPreviewSheetOpen

  if (isPreviewSheetOpen()) {
    const catalogJson = serializeWidgets(orderedWidgets)
    if (Platform.OS === 'ios') IOSWidgetPreview.update(catalogJson)
    else if (Platform.OS === 'android') AndroidWidgetPreview.update(catalogJson)
  }
}
