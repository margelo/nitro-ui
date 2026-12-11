import { flattenTree, serializeSwiftUIColor } from 'nitro-ui-swiftui'
import { decodeActionEvent, type WidgetActionEvent } from './actions'
import type { Control } from './defineControl'
import type { LiveActivity } from './defineLiveActivity'
import type { LocalizedString, Widget } from './defineWidget'
import { AndroidWidgets, type AndroidLiveActivityRecord } from './specs/AndroidWidgets.nitro'
import type { WidgetColorScheme, WidgetContext, WidgetFamily, WidgetLayoutDirection, WidgetSize } from './specs/WidgetProvider.nitro'
import { absoluteURL, configureURLScheme, configuredURLScheme } from './urls'

// Android widgets live in the app's process, so the app's runtime renders their timelines and
// native code draws the entry for the current time with Glance, even while the app isn't running.

/** Typical launcher sizes in dp for the families Android shows: 2x2, 4x2 and 4x4 cells. */
const androidSizes: Partial<Record<WidgetFamily, WidgetSize>> = {
  small: { width: 150, height: 150 },
  medium: { width: 320, height: 150 },
  large: { width: 320, height: 320 },
}

const registered = new Map<string, Widget>()
const registeredControls = new Map<string, Control>()
const registeredActivities = new Map<string, LiveActivity>()
const activityKinds = new Map<string, { kind: string; attributesJson: string }>()
const actionListeners = new Set<(event: WidgetActionEvent) => void>()
const pendingActionEvents: WidgetActionEvent[] = []
const maxPendingActionEvents = 50
let listening = false

function baseLocalizedText(value: LocalizedString): string {
  if (typeof value === 'string') return value
  const english = Object.entries(value).find(([locale]) => locale === 'en' || locale.startsWith('en-') || locale.startsWith('en_'))
  return english?.[1] ?? Object.values(value)[0] ?? ''
}

function listen(): void {
  if (listening) return
  listening = true
  AndroidWidgets.setOnUpdateRequest((kind) => {
    renderAndroidWidget(kind).catch((error: unknown) => console.error(`The ${kind} widget failed to render:`, error))
  })
  AndroidWidgets.setOnAction((json) => {
    performAndroidAction(json).catch((error: unknown) => console.error('A widget action failed:', error))
  })
  AndroidWidgets.setOnControlRequest((kind) => {
    renderAndroidControl(kind).catch((error: unknown) => console.error(`The ${kind} control failed to render:`, error))
  })
  AndroidWidgets.setOnControlPerform((json) => {
    performAndroidControl(json).catch((error: unknown) => console.error('A control action failed:', error))
  })
}

async function performAndroidControl(json: string): Promise<void> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return
  }
  if (typeof parsed !== 'object' || parsed === null) return
  if (!('kind' in parsed) || typeof parsed.kind !== 'string') return
  const value = 'value' in parsed && typeof parsed.value === 'boolean' ? parsed.value : undefined
  const control = registeredControls.get(parsed.kind)
  if (control === undefined) return
  const configuration = parseConfiguration(AndroidWidgets.getControlConfiguration(parsed.kind))
  await control.perform(value, configuration)
  await renderAndroidControl(parsed.kind)
}

async function performAndroidAction(json: string): Promise<void> {
  const event = decodeActionEvent(json)
  if (event === undefined) return
  const widget = registered.get(event.kind)
  if (widget !== undefined) {
    // The widget's own handler runs first, as in the iOS extension, then the widget redraws.
    await widget.perform(event.encodedAction, event.value)
    await renderAndroidWidget(event.kind)
  } else {
    const activity = registeredActivities.get(event.kind)
    if (activity !== undefined) {
      await activity.perform(event.encodedAction, event.value)
    }
  }
  if (actionListeners.size === 0) {
    pendingActionEvents.push(event)
    while (pendingActionEvents.length > maxPendingActionEvents) pendingActionEvents.shift()
    return
  }
  for (const listener of actionListeners) listener(event)
}

/** Serves Android widgets, Quick Settings Tiles, and Live Updates from the app's runtime. Call it once, when the app starts. */
export function registerAndroidWidgets(
  widgets: ReadonlyArray<Widget>,
  options: { scheme?: string; controls?: ReadonlyArray<Control>; activities?: ReadonlyArray<LiveActivity> } = {}
): void {
  if (options.scheme !== undefined) {
    configureURLScheme(options.scheme)
  } else if (configuredURLScheme() === undefined) {
    configureURLScheme(AndroidWidgets.getURLScheme())
  }
  for (const widget of widgets) registered.set(widget.kind, widget)
  for (const control of options.controls ?? []) registeredControls.set(control.kind, control)
  for (const activity of options.activities ?? []) registeredActivities.set(activity.kind, activity)
  listen()
}

export function hasAndroidControl(kind: string): boolean {
  return registeredControls.has(kind)
}

export async function renderAndroidControl(kind: string): Promise<void> {
  const control = registeredControls.get(kind)
  if (control === undefined) return
  try {
    const configuration = parseConfiguration(AndroidWidgets.getControlConfiguration(kind))
    const state = await control.state(configuration)
    const title = state.title ?? baseLocalizedText(control.displayName)
    let status = state.status
    if (status === undefined && control.type === 'toggle') {
      status = state.isOn === true ? 'On' : 'Off'
    }
    AndroidWidgets.setControlState(
      kind,
      JSON.stringify({
        title: title,
        status: status ?? null,
        isOn: state.isOn === true,
        icon: state.icon ?? control.icon,
      })
    )
  } catch (error) {
    console.error(`The ${kind} control failed to render:`, error)
  }
}

export async function renderAllAndroidControls(): Promise<void> {
  await Promise.all(Array.from(registeredControls.keys(), (kind) => renderAndroidControl(kind)))
}

interface LiveUpdateActionButton {
  label: string
  action: string
}

interface LiveUpdateSummary {
  title: string
  subtitle: string
  progress: number
  maxProgress: number
  accentColor: string | undefined
  url: string | undefined
  actionsJson: string | undefined
}

function collectButtonSubtree(nodes: ReadonlyArray<unknown>, startIndex: number, visited: Set<number>, texts: string[]): void {
  if (visited.has(startIndex)) return
  visited.add(startIndex)
  const node = nodes[startIndex]
  if (typeof node !== 'object' || node === null) return
  if ('text' in node && typeof node.text === 'string' && node.text.trim().length > 0) {
    texts.push(node.text.trim())
  }
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children) {
      if (typeof child === 'number') collectButtonSubtree(nodes, child, visited, texts)
    }
  }
}

function summarizeLiveActivity(kind: string, attributesJson: string, stateJson: string): LiveUpdateSummary {
  const activity = registeredActivities.get(kind)
  if (activity !== undefined) {
    try {
      const views = activity.describe(attributesJson, stateJson, false)
      const flattened = flattenTree(views.lockScreen)
      const buttonOwnedIndices = new Set<number>()
      const actionButtons: LiveUpdateActionButton[] = []
      for (const [index, node] of flattened.nodes.entries()) {
        if ('control' in node && node.control === 'button' && 'action' in node && typeof node.action === 'string') {
          const labelParts: string[] = []
          collectButtonSubtree(flattened.nodes, index, buttonOwnedIndices, labelParts)
          const label = labelParts.join(' ').trim()
          if (label.length > 0 && actionButtons.length < 3) {
            actionButtons.push({ label: label, action: node.action })
          }
        }
      }
      const texts: string[] = []
      let progress = -1
      let maxProgress = -1
      for (const [index, node] of flattened.nodes.entries()) {
        if (buttonOwnedIndices.has(index)) continue
        if ('text' in node && node.text.trim().length > 0) {
          texts.push(node.text.trim())
        } else if ('progress' in node && node.value !== undefined) {
          const total = node.total ?? 1
          if (total > 0) {
            progress = Math.round(Math.max(0, Math.min(1, node.value / total)) * 1000)
            maxProgress = 1000
          }
        }
      }
      const rawAccent = views.keylineTint ?? views.background
      return {
        title: texts[0] ?? kind,
        subtitle: texts.slice(1, 3).join(' · '),
        progress: progress,
        maxProgress: maxProgress,
        accentColor: rawAccent === undefined ? undefined : serializeSwiftUIColor(rawAccent),
        url: views.url === undefined ? undefined : absoluteURL(views.url, `The ${kind} Live Activity`),
        actionsJson: actionButtons.length > 0 ? JSON.stringify(actionButtons) : undefined,
      }
    } catch (error) {
      console.error(`The ${kind} Live Activity failed to render for Android:`, error)
    }
  }
  let parsedState: unknown
  try {
    parsedState = JSON.parse(stateJson)
  } catch {
    parsedState = undefined
  }
  let title = kind
  let subtitle = ''
  let progress = -1
  let maxProgress = -1
  if (typeof parsedState === 'object' && parsedState !== null) {
    const entries = Object.entries(parsedState)
    const strings = entries.filter(([, v]) => typeof v === 'string').map(([, v]) => String(v))
    if (strings[0] !== undefined) title = strings[0]
    if (strings[1] !== undefined) subtitle = strings[1]
    const rawProgress = 'progress' in parsedState ? parsedState.progress : undefined
    if (typeof rawProgress === 'number' && Number.isFinite(rawProgress)) {
      progress = Math.round(Math.max(0, Math.min(1, rawProgress)) * 1000)
      maxProgress = 1000
    }
  }
  return {
    title: title,
    subtitle: subtitle,
    progress: progress,
    maxProgress: maxProgress,
    accentColor: undefined,
    url: undefined,
    actionsJson: undefined,
  }
}

export function startAndroidLiveActivity(kind: string, attributesJson: string, stateJson: string): string {
  const summary = summarizeLiveActivity(kind, attributesJson, stateJson)
  const id = AndroidWidgets.startLiveActivity(
    kind,
    summary.title,
    summary.subtitle,
    summary.progress,
    summary.maxProgress,
    summary.accentColor,
    summary.url,
    summary.actionsJson,
    attributesJson,
    stateJson
  )
  activityKinds.set(id, { kind: kind, attributesJson: attributesJson })
  return id
}

export function updateAndroidLiveActivity(
  id: string,
  stateJson: string,
  alert?: { title: string; body?: string }
): void {
  let info = activityKinds.get(id)
  if (info === undefined) {
    const existing = AndroidWidgets.listLiveActivities().find((item) => item.id === id)
    if (existing !== undefined) {
      info = { kind: existing.kind, attributesJson: existing.attributes }
      activityKinds.set(id, info)
    }
  }
  const summary = info !== undefined
    ? summarizeLiveActivity(info.kind, info.attributesJson, stateJson)
    : summarizeLiveActivity('Live Activity', '{}', stateJson)
  AndroidWidgets.updateLiveActivity(
    id,
    summary.title,
    summary.subtitle,
    summary.progress,
    summary.maxProgress,
    summary.actionsJson,
    stateJson,
    alert?.title,
    alert?.body
  )
}

export function endAndroidLiveActivity(id: string, stateJson: string | undefined, immediate: boolean): void {
  AndroidWidgets.endLiveActivity(id, stateJson, immediate)
  if (immediate) activityKinds.delete(id)
}

export function listAndroidLiveActivities(): AndroidLiveActivityRecord[] {
  return AndroidWidgets.listLiveActivities()
}

export function addAndroidActionListener(listener: (event: WidgetActionEvent) => void): () => void {
  actionListeners.add(listener)
  listen()
  if (pendingActionEvents.length > 0) {
    const queued = pendingActionEvents.splice(0, pendingActionEvents.length)
    for (const event of queued) listener(event)
  }
  return () => {
    actionListeners.delete(listener)
  }
}

function parseConfiguration(json: string | undefined): Record<string, string> {
  if (json === undefined) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null) return {}
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'string') result[key] = value
    else if (typeof value === 'number' || typeof value === 'boolean') result[key] = String(value)
  }
  return result
}

interface AndroidEnvironment {
  locale: string | undefined
  layoutDirection: WidgetLayoutDirection
  timeZone: string | undefined
  uses24HourClock: boolean | undefined
  colorScheme: WidgetColorScheme
}

function readAndroidEnvironment(): AndroidEnvironment {
  let parsed: unknown
  try {
    parsed = JSON.parse(AndroidWidgets.getEnvironmentJson())
  } catch {
    parsed = undefined
  }
  let locale: string | undefined
  let layoutDirection: WidgetLayoutDirection = 'ltr'
  let timeZone: string | undefined
  let uses24HourClock: boolean | undefined
  let colorScheme: WidgetColorScheme = 'light'
  if (typeof parsed === 'object' && parsed !== null) {
    const rawLocale: unknown = Reflect.get(parsed, 'locale')
    if (typeof rawLocale === 'string' && rawLocale.length > 0) locale = rawLocale
    const rawDir: unknown = Reflect.get(parsed, 'layoutDirection')
    if (rawDir === 'rtl') layoutDirection = 'rtl'
    const rawTimeZone: unknown = Reflect.get(parsed, 'timeZone')
    if (typeof rawTimeZone === 'string' && rawTimeZone.length > 0) timeZone = rawTimeZone
    const raw24: unknown = Reflect.get(parsed, 'uses24HourClock')
    if (typeof raw24 === 'boolean') uses24HourClock = raw24
    const rawScheme: unknown = Reflect.get(parsed, 'colorScheme')
    if (rawScheme === 'dark') colorScheme = 'dark'
  }
  return {
    locale: locale,
    layoutDirection: layoutDirection,
    timeZone: timeZone,
    uses24HourClock: uses24HourClock,
    colorScheme: colorScheme,
  }
}

function serializeDualThemeEntry(
  date: number,
  url: string | null,
  renderForContext: (context: WidgetContext) => ReturnType<Widget['describePlaceholder']>,
  lightContext: WidgetContext,
  darkContext: WidgetContext,
) {
  const lightTree = flattenTree(renderForContext(lightContext))
  const darkTree = flattenTree(renderForContext(darkContext))
  if (JSON.stringify(darkTree) === JSON.stringify(lightTree)) {
    return { date: date, url: url, nodes: lightTree.nodes, root: lightTree.root }
  }
  return {
    date: date,
    url: url,
    nodes: lightTree.nodes,
    root: lightTree.root,
    darkNodes: darkTree.nodes,
    darkRoot: darkTree.root,
  }
}

async function serializeTimelines(widget: Widget, configuration: Record<string, string>): Promise<string> {
  const environment = readAndroidEnvironment()
  const families = []
  for (const family of widget.families) {
    const size = androidSizes[family]
    if (size === undefined) continue
    const baseContext: WidgetContext = {
      family: family,
      size: size,
      isPreview: false,
      configuration: configuration,
      colorScheme: environment.colorScheme,
      renderingMode: 'fullColor',
      showsContainerBackground: true,
      layoutDirection: environment.layoutDirection,
      locale: environment.locale,
      timeZone: environment.timeZone,
      uses24HourClock: environment.uses24HourClock,
    }
    const lightContext: WidgetContext = { ...baseContext, colorScheme: 'light' }
    const darkContext: WidgetContext = { ...baseContext, colorScheme: 'dark' }
    try {
      const described = await widget.describeEntries(baseContext)
      if (described.entries.length > 0) {
        families.push({
          family: family,
          width: size.width,
          height: size.height,
          reloadPolicy: described.reloadPolicy,
          reloadDate: described.reloadDate ?? null,
          entries: described.entries.map((entry) =>
            serializeDualThemeEntry(entry.date, entry.url ?? null, entry.render, lightContext, darkContext),
          ),
        })
        continue
      }
    } catch (error) {
      console.error(`The ${widget.kind} widget failed to render for ${family}:`, error)
    }
    families.push({
      family: family,
      width: size.width,
      height: size.height,
      reloadPolicy: 'after',
      reloadDate: Date.now() + 15 * 60_000,
      entries: [
        serializeDualThemeEntry(
          Date.now(),
          null,
          (ctx) => widget.describePlaceholder(ctx),
          lightContext,
          darkContext,
        ),
      ],
    })
  }
  if (families.length === 0 && __DEV__) console.warn(`The ${widget.kind} widget has no family Android shows. Add small, medium or large.`)
  const gradientDirection = widget.backgroundGradient?.direction ?? 'vertical'
  let startPoint = 'top'
  let endPoint = 'bottom'
  if (gradientDirection === 'horizontal') {
    startPoint = 'leading'
    endPoint = 'trailing'
  } else if (gradientDirection === 'diagonal') {
    startPoint = 'topLeading'
    endPoint = 'bottomTrailing'
  }
  const backgroundGradient = widget.backgroundGradient === undefined
    ? null
    : {
        kind: widget.backgroundGradient.kind ?? 'linear',
        colors: widget.backgroundGradient.colors.map(serializeSwiftUIColor),
        stops: widget.backgroundGradient.stops !== undefined ? [...widget.backgroundGradient.stops] : undefined,
        startPoint: startPoint,
        endPoint: endPoint,
      }
  return JSON.stringify({
    background: widget.background === undefined ? null : serializeSwiftUIColor(widget.background),
    backgroundGradient: backgroundGradient,
    contentMarginsDisabled: widget.contentMarginsDisabled === true,
    families: families,
  })
}

/** Renders a kind's default timeline and any per-instance configured timelines, and hands them to Glance. */
export async function renderAndroidWidget(kind: string): Promise<void> {
  const widget = registered.get(kind)
  if (widget === undefined) {
    if (__DEV__) console.warn(`No widget with the kind ${kind} is registered. Pass it to Widgets.register when the app starts.`)
    return
  }
  const defaultPayload = await serializeTimelines(widget, {})
  AndroidWidgets.setTimelines(kind, defaultPayload)

  if (widget.parameters.length > 0) {
    const placed = AndroidWidgets.getPlacedWidgets().filter((entry) => entry.kind === kind)
    for (const entry of placed) {
      const rawConfig = AndroidWidgets.getWidgetConfiguration(kind, entry.id)
      if (rawConfig === undefined) continue
      const configuration = parseConfiguration(rawConfig)
      const instancePayload = await serializeTimelines(widget, configuration)
      AndroidWidgets.setWidgetTimelines(kind, entry.id, instancePayload)
    }
  }
}

export async function renderAllAndroidWidgets(): Promise<void> {
  await Promise.all(Array.from(registered.keys(), (kind) => renderAndroidWidget(kind)))
}

/** Maps a placed widget's size to the family whose layout it shows. */
export function androidFamily(width: number, height: number): WidgetFamily {
  if (width >= 250 && height >= 250) return 'large'
  if (width >= 250) return 'medium'
  return 'small'
}
