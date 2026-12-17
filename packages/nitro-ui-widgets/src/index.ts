export { Box, Button, Capsule, Chart, Circle, Column, DateText, Divider, Gauge, Icon, Image, Link, List, ProgressBar, ProgressRing, Rectangle, Row, Spacer, Text, Toggle } from './components'
export type {
  AdaptiveColor,
  BoxAlignment,
  BoxProps,
  ButtonProps,
  ChartPoint,
  ChartProps,
  DividerProps,
  GaugeProps,
  ImageProps,
  ImageSource,
  ListProps,
  ProgressProps,
  RectangleProps,
  RenderingMode,
  ShapeProps,
  StaticWidgetColor,
  WidgetGradient,
  ColumnProps,
  DateFormat,
  DateTextProps,
  FontWeight,
  HorizontalPosition,
  IconProps,
  LayoutProps,
  LinkProps,
  RowProps,
  SpacerProps,
  TextChild,
  TextProps,
  TextStyleProps,
  ToggleProps,
  TextVariant,
  VerticalPosition,
  WidgetChild,
  WidgetColor,
  WidgetElement,
} from './components'
export { defineControl } from './defineControl'
export type { ButtonControlDefinition, Control, ControlAppearance, ControlDefinition, ControlRenderContext, ToggleControlDefinition } from './defineControl'
export { defineLiveActivity } from './defineLiveActivity'
export type { LiveActivity, LiveActivityDefinition, LiveActivityRenderContext, LiveActivityViews } from './defineLiveActivity'
export { defineWidget } from './defineWidget'
export { configureURLScheme, configuredURLScheme } from './urls'
export type { WidgetActionEvent } from './actions'
export type {
  LocalizedString,
  Timeline,
  TimelineEntry,
  Widget,
  WidgetActionHandler,
  WidgetConfiguration,
  WidgetContactValue,
  WidgetDefinition,
  WidgetEntityOption,
  WidgetFileValue,
  WidgetLocationValue,
  WidgetParameter,
  WidgetRecommendation,
  WidgetRenderContext,
} from './defineWidget'
export type { LiveActivityFamily, LiveActivityStatus } from './specs/LiveActivities.nitro'
export type {
  PlacedWidget,
  WidgetColorScheme,
  WidgetContext,
  WidgetEntryRelevance,
  WidgetFamily,
  WidgetLayoutDirection,
  WidgetRenderingMode,
  WidgetSize,
} from './specs/WidgetProvider.nitro'
// Types of `fetch` and the other networking globals, which the bundler installs when a widget uses them.
import type {} from 'nitro-networking/globals'
import { Platform } from 'nitro-ui-core'
import { decodeActionEvent, type WidgetActionEvent } from './actions'
import { LiveActivities as NativeLiveActivities, type LiveActivityStatus } from './specs/LiveActivities.nitro'
import { Widgets as NativeWidgets, type PlacedWidget, type WidgetFamily } from './specs/WidgetProvider.nitro'
import {
  addAndroidActionListener,
  androidFamily,
  endAndroidLiveActivity,
  hasAndroidControl,
  listAndroidLiveActivities,
  registerAndroidWidgets,
  renderAllAndroidControls,
  renderAllAndroidWidgets,
  renderAndroidControl,
  renderAndroidWidget,
  startAndroidLiveActivity,
  updateAndroidLiveActivity,
} from './android'
import type { Control } from './defineControl'
import type { LiveActivity } from './defineLiveActivity'
import type { Widget, WidgetEntityOption } from './defineWidget'
import { AndroidWidgets } from './specs/AndroidWidgets.nitro'

export interface WidgetPushEvent {
  token: string
  widgets: Array<{ kind: string; family: WidgetFamily }>
}

export interface ControlPushEvent {
  controls: Array<{ id: string; kind: string; token: string }>
}

const validFamilies = new Set<string>(['small', 'medium', 'large', 'extraLarge', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'])

function isWidgetFamily(value: unknown): value is WidgetFamily {
  return typeof value === 'string' && validFamilies.has(value)
}

function decodePushEvent(json: string): WidgetPushEvent | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return undefined
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined
  if (!('token' in parsed) || typeof parsed.token !== 'string') return undefined
  const widgets: Array<{ kind: string; family: WidgetFamily }> = []
  if ('widgets' in parsed && Array.isArray(parsed.widgets)) {
    for (const item of parsed.widgets) {
      if (typeof item !== 'object' || item === null) continue
      if ('kind' in item && typeof item.kind === 'string' && 'family' in item && isWidgetFamily(item.family)) {
        widgets.push({ kind: item.kind, family: item.family })
      }
    }
  }
  return { token: parsed.token, widgets: widgets }
}

function decodeControlPushEvent(json: string): ControlPushEvent | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return undefined
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined
  const controls: Array<{ id: string; kind: string; token: string }> = []
  if ('controls' in parsed && Array.isArray(parsed.controls)) {
    for (const item of parsed.controls) {
      if (typeof item !== 'object' || item === null) continue
      if (
        'id' in item && typeof item.id === 'string' &&
        'kind' in item && typeof item.kind === 'string' &&
        'token' in item && typeof item.token === 'string'
      ) {
        controls.push({ id: item.id, kind: item.kind, token: item.token })
      }
    }
  }
  return { controls: controls }
}

function logRenderError(error: unknown): void {
  console.error('A widget failed to render:', error)
}

const actionListeners = new Set<(event: WidgetActionEvent) => void>()
let listeningForActions = false
const pushTokenListeners = new Set<(event: WidgetPushEvent) => void>()
let listeningForPushTokens = false
const controlPushTokenListeners = new Set<(event: ControlPushEvent) => void>()
let listeningForControlPushTokens = false

/**
 * Shares data between the app and its widgets, and asks WidgetKit for new timelines.
 * Data lives in the App Group that `ios.appGroup` in app.json configures.
 */
export const Widgets = {
  /**
   * Serves the app's widgets, Quick Settings Tiles, and Live Updates on Android, where they live in
   * the app's process: the app's runtime renders their timelines whenever Android or the app asks.
   * Call it once when the app starts. iOS widgets run in their extension, so this does nothing there.
   */
  register(
    widgets: ReadonlyArray<Widget>,
    options: { scheme?: string; controls?: ReadonlyArray<Control>; activities?: ReadonlyArray<LiveActivity> } = {}
  ): void {
    if (Platform.OS !== 'android') return
    registerAndroidWidgets(widgets, options)
    renderAllAndroidWidgets().catch(logRenderError)
    renderAllAndroidControls().catch(logRenderError)
  },
  reloadTimelines(kind: string): void {
    if (Platform.OS === 'android') {
      renderAndroidWidget(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadTimelines(kind)
  },
  reloadAllTimelines(): void {
    if (Platform.OS === 'android') {
      renderAllAndroidWidgets().catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadAllTimelines()
  },
  /**
   * Asks iOS to read a Control Center control's state again, or updates the corresponding Android
   * Quick Settings Tile, after the app changed what it shows. `setData` and `removeData` do this for
   * the same kind.
   */
  reloadControls(kind: string): void {
    if (Platform.OS === 'android') {
      renderAndroidControl(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadControls(kind)
  },
  reloadAllControls(): void {
    if (Platform.OS === 'android') {
      renderAllAndroidControls().catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadAllControls()
  },
  /** The App Group the app and its widgets share, or `undefined` when app.json sets none. */
  get appGroup(): string | undefined {
    if (Platform.OS !== 'ios') return undefined
    return NativeWidgets.getAppGroup()
  },
  /**
   * Stores data for a widget kind and reloads its timelines. The widget reads it with `getData`.
   * The data is stored as JSON, so `Date`s arrive as strings.
   */
  setData(kind: string, data: unknown): void {
    const json = JSON.stringify(data)
    if (json === undefined) throw new Error(`Widget data for ${kind} must be JSON-serializable.`)
    if (Platform.OS === 'android') {
      AndroidWidgets.setData(kind, json)
      renderAndroidWidget(kind).catch(logRenderError)
      if (hasAndroidControl(kind)) renderAndroidControl(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.setData(kind, json)
  },
  /**
   * Reads the data `setData` stored for a widget kind, or `undefined` if there is none. An older app
   * version may have stored it, so validate it, for example with zod, before use.
   */
  getData(kind: string): unknown {
    let json: string | undefined
    if (Platform.OS === 'android') json = AndroidWidgets.getData(kind)
    else if (Platform.OS === 'ios') json = NativeWidgets.getData(kind)
    if (json === undefined) return undefined
    const data: unknown = JSON.parse(json)
    return data
  },
  /** Removes the data stored for a widget kind and reloads its timelines. */
  removeData(kind: string): void {
    if (Platform.OS === 'android') {
      AndroidWidgets.removeData(kind)
      renderAndroidWidget(kind).catch(logRenderError)
      if (hasAndroidControl(kind)) renderAndroidControl(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.removeData(kind)
  },
  /**
   * Downloads images into the App Group, where widgets draw them with `<Image source={{ key }} />`.
   * Widgets can't download images while they render, so preload them before reloading the widget.
   * Each image may be at most `maxBytes`, 500 KB by default.
   */
  async preloadImages(images: ReadonlyArray<{ key: string; url: string }>, options: { maxBytes?: number } = {}): Promise<void> {
    const maxBytes = options.maxBytes ?? 500_000
    if (Platform.OS === 'android') {
      await Promise.all(images.map((image) => AndroidWidgets.preloadImage(image.key, image.url, maxBytes)))
      return
    }
    if (Platform.OS !== 'ios') return
    await Promise.all(images.map((image) => NativeWidgets.preloadImage(image.key, image.url, maxBytes)))
  },
  /** Removes a preloaded image. */
  removeImage(key: string): void {
    if (Platform.OS === 'android') {
      AndroidWidgets.removeImage(key)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.removeImage(key)
  },
  /**
   * Sets the choices of a widget's `dynamic` parameter, such as the user's lists or teams, and reloads
   * its timelines. Edit Widget (iOS) and the widget configuration screen (Android) list them in this order.
   */
  setParameterOptions(kind: string, parameter: string, options: ReadonlyArray<{ value: string; title: string }>): void {
    const entries = options.map((option) => ({ value: option.value, title: option.title }))
    if (__DEV__) recordDevParameterOptions(kind, parameter, entries)
    const json = JSON.stringify(entries)
    if (Platform.OS === 'android') {
      AndroidWidgets.setParameterOptions(kind, parameter, json)
      renderAndroidWidget(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.setParameterOptions(kind, parameter, json)
  },
  /**
   * Sets structured choices for a widget's `entity` parameter (with title, optional subtitle, SF Symbol
   * image, and custom fields) and reloads its timelines.
   */
  setEntityOptions(kind: string, parameter: string, options: ReadonlyArray<WidgetEntityOption>): void {
    const entries = options.map((option) => ({
      value: option.id,
      id: option.id,
      title: option.title,
      subtitle: option.subtitle,
      image: option.image,
      fields: option.fields,
    }))
    if (__DEV__) {
      recordDevParameterOptions(
        kind,
        parameter,
        entries.map((entry) => ({
          value: JSON.stringify(entry),
          title: entry.subtitle === undefined ? entry.title : `${entry.title} · ${entry.subtitle}`,
        })),
      )
    }
    const json = JSON.stringify(entries)
    if (Platform.OS === 'android') {
      AndroidWidgets.setParameterOptions(kind, parameter, json)
      renderAndroidWidget(kind).catch(logRenderError)
      return
    }
    if (Platform.OS !== 'ios') return
    NativeWidgets.setParameterOptions(kind, parameter, json)
  },
  /**
   * Calls `listener` with each action a widget `Button` or `Toggle` ran, after the widget's own handler.
   * Actions that ran while the app wasn't running arrive when it next listens or becomes active.
   * Returns a function that removes the listener.
   */
  addActionListener(listener: (event: WidgetActionEvent) => void): () => void {
    if (Platform.OS === 'android') return addAndroidActionListener(listener)
    if (Platform.OS !== 'ios') return () => {}
    actionListeners.add(listener)
    if (listeningForActions === false) {
      listeningForActions = true
      NativeWidgets.setOnAction((json) => {
        const event = decodeActionEvent(json)
        if (event === undefined) return
        for (const each of actionListeners) each(event)
      })
    }
    return () => {
      actionListeners.delete(listener)
      if (actionListeners.size === 0 && listeningForActions) {
        listeningForActions = false
        NativeWidgets.setOnAction(undefined)
      }
    }
  },
  /** The widgets the user placed, with their families. */
  async getPlacedWidgets(): Promise<PlacedWidget[]> {
    if (Platform.OS === 'android') {
      return AndroidWidgets.getPlacedWidgets().map((widget) => ({ kind: widget.kind, family: androidFamily(widget.width, widget.height) }))
    }
    if (Platform.OS !== 'ios') return []
    return await NativeWidgets.getPlacedWidgets()
  },
  /** Whether the current Android launcher supports pinning widgets directly from inside the app. */
  get canPinWidgets(): boolean {
    if (Platform.OS !== 'android') return false
    return AndroidWidgets.isPinSupported()
  },
  /** Prompts the Android launcher to pin the widget of `kind` to the Home Screen. Returns `false` on iOS or unsupported launchers. */
  async requestPin(kind: string): Promise<boolean> {
    if (Platform.OS !== 'android') return false
    return await AndroidWidgets.requestPin(kind)
  },
  /**
   * Pushes a live Glance-composed preview into Android 15+'s widget picker (`AppWidgetManager.setWidgetPreview`).
   * Returns `true` when updated, or `false` on iOS and Android 14 or earlier.
   */
  async updatePreview(kind: string): Promise<boolean> {
    if (Platform.OS !== 'android') return false
    return await AndroidWidgets.updatePreview(kind)
  },
  /** Invalidates iOS 17+ Smart Stack widget recommendations so WidgetKit queries fresh suggestions. */
  invalidateRecommendations(): void {
    if (Platform.OS !== 'ios') return
    NativeWidgets.invalidateRecommendations()
  },
  /**
   * Calls `listener` when iOS 26+ WidgetKit reports a widget push token change (for widgets with `push: true`).
   * Updates recorded while the app wasn't running are delivered when a listener attaches or the app becomes active.
   */
  addPushTokenListener(listener: (event: WidgetPushEvent) => void): () => void {
    if (Platform.OS !== 'ios') return () => {}
    pushTokenListeners.add(listener)
    if (listeningForPushTokens === false) {
      listeningForPushTokens = true
      NativeWidgets.setOnPushToken((json) => {
        const event = decodePushEvent(json)
        if (event === undefined) return
        for (const each of pushTokenListeners) each(event)
      })
    }
    return () => {
      pushTokenListeners.delete(listener)
      if (pushTokenListeners.size === 0 && listeningForPushTokens) {
        listeningForPushTokens = false
        NativeWidgets.setOnPushToken(undefined)
      }
    }
  },
  /**
   * Calls `listener` when iOS 18+ ControlPushHandler reports control push token changes (for controls with `push: true`).
   * Updates recorded while the app wasn't running are delivered when a listener attaches or the app becomes active.
   */
  addControlPushTokenListener(listener: (event: ControlPushEvent) => void): () => void {
    if (Platform.OS !== 'ios') return () => {}
    controlPushTokenListeners.add(listener)
    if (listeningForControlPushTokens === false) {
      listeningForControlPushTokens = true
      NativeWidgets.setOnControlPushToken((json) => {
        const event = decodeControlPushEvent(json)
        if (event === undefined) return
        for (const each of controlPushTokenListeners) each(event)
      })
    }
    return () => {
      controlPushTokenListeners.delete(listener)
      if (controlPushTokenListeners.size === 0 && listeningForControlPushTokens) {
        listeningForControlPushTokens = false
        NativeWidgets.setOnControlPushToken(undefined)
      }
    }
  },
}

/** A running or recently ended Live Activity. */
export interface LiveActivityInfo {
  id: string
  kind: string
  status: LiveActivityStatus
  /** The attributes it started with, decoded from JSON. Check their shape before use. */
  attributes: unknown
  /** Its latest state, decoded from JSON. Check its shape before use. */
  state: unknown
}

const liveActivityMaxBytes = 3_500
const utf8Encoder = new TextEncoder()

function utf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).byteLength
}

function toJSON(value: unknown, what: string): string {
  const json = JSON.stringify(value)
  if (json === undefined) throw new Error(`The ${what} must be JSON-serializable.`)
  // ActivityKit limits an activity's attributes and state to 4 KB together.
  const bytes = utf8ByteLength(json)
  if (bytes > liveActivityMaxBytes) throw new Error(`The ${what} is ${bytes} bytes. Live Activities allow about 4 KB, so send ids and short text.`)
  return json
}

function parseJSONSafe(json: string): unknown {
  try {
    return JSON.parse(json)
  } catch {
    return undefined
  }
}

function listeners<T extends unknown[]>(install: (emit: (...args: T) => void) => void) {
  const set = new Set<(...args: T) => void>()
  let installed = false
  return (listener: (...args: T) => void): (() => void) => {
    if (Platform.OS !== 'ios') return () => {}
    set.add(listener)
    if (installed === false) {
      installed = true
      install((...args) => {
        for (const each of set) each(...args)
      })
    }
    return () => {
      set.delete(listener)
    }
  }
}

/**
 * Starts, updates and ends Live Activities on iOS (ActivityKit / Dynamic Island) and Android
 * (ongoing progress notifications, using Android 16 ProgressStyle Live Updates when available).
 */
export const LiveActivities = {
  /** Whether the user allows Live Activities / notifications for the app. */
  get enabled(): boolean {
    if (Platform.OS === 'android') return AndroidWidgets.areLiveActivitiesEnabled()
    if (Platform.OS !== 'ios') return false
    return NativeLiveActivities.areEnabled()
  },
  /**
   * Starts an activity and returns its id. Set `push` to get a push token from `addPushTokenListener`
   * on iOS, so a server can update it with `{"content-state": {"json": "<state as a JSON string>"}}`.
   */
  start(kind: string, attributes: unknown, state: unknown, options: { staleDate?: Date; relevanceScore?: number; push?: boolean } = {}): string {
    const attributesJSON = toJSON(attributes, `${kind} attributes`)
    const stateJSON = toJSON(state, `${kind} state`)
    if (Platform.OS === 'android') {
      return startAndroidLiveActivity(kind, attributesJSON, stateJSON)
    }
    if (Platform.OS !== 'ios') throw new Error('Live Activities are only on iOS and Android.')
    const totalBytes = utf8ByteLength(JSON.stringify({ kind: kind, json: attributesJSON })) + utf8ByteLength(JSON.stringify({ json: stateJSON }))
    if (totalBytes > liveActivityMaxBytes) {
      throw new Error(`The ${kind} attributes and state together are ${totalBytes} bytes. Live Activities allow about 4 KB, so send ids and short text.`)
    }
    return NativeLiveActivities.start(kind, attributesJSON, stateJSON, {
      staleDate: options.staleDate?.getTime(),
      relevanceScore: options.relevanceScore,
      push: options.push ?? false,
    })
  },
  /** Shows a new state. An `alert` lights up the screen and shows the banner, like a notification. */
  async update(id: string, state: unknown, options: { staleDate?: Date; alert?: { title: string; body?: string } } = {}): Promise<void> {
    if (Platform.OS === 'android') {
      updateAndroidLiveActivity(id, toJSON(state, 'Live Activity state'), options.alert)
      return
    }
    if (Platform.OS !== 'ios') return
    await NativeLiveActivities.update(id, toJSON(state, 'Live Activity state'), options.staleDate?.getTime(), options.alert?.title, options.alert?.body)
  },
  /**
   * Ends an activity, optionally with a final state. By default the system keeps it on the Lock Screen
   * for up to four hours (iOS) or leaves it swipeable (Android). `immediate` removes it now.
   */
  async end(id: string, options: { state?: unknown; dismissal?: 'default' | 'immediate' | Date } = {}): Promise<void> {
    let state: string | undefined
    if (options.state !== undefined) {
      state = toJSON(options.state, 'Live Activity state')
    }
    const dismissal = options.dismissal ?? 'default'
    if (Platform.OS === 'android') {
      endAndroidLiveActivity(id, state, dismissal === 'immediate')
      return
    }
    if (Platform.OS !== 'ios') return
    if (dismissal instanceof Date) {
      await NativeLiveActivities.end(id, state, 'after', dismissal.getTime())
      return
    }
    await NativeLiveActivities.end(id, state, dismissal, undefined)
  },
  /** The app's activities, including ones a push started on iOS. */
  list(): LiveActivityInfo[] {
    if (Platform.OS === 'android') {
      return listAndroidLiveActivities().map((activity) => ({
        id: activity.id,
        kind: activity.kind,
        status: activity.status,
        attributes: parseJSONSafe(activity.attributes),
        state: parseJSONSafe(activity.state),
      }))
    }
    if (Platform.OS !== 'ios') return []
    return NativeLiveActivities.list().map((activity) => ({
      id: activity.id,
      kind: activity.kind,
      status: activity.status,
      attributes: parseJSONSafe(activity.attributes),
      state: parseJSONSafe(activity.state),
    }))
  },
  /** Calls `listener` with each activity's APNs push token, as hex, whenever it changes. */
  addPushTokenListener: listeners<[id: string, token: string]>((emit) => NativeLiveActivities.setOnPushToken(emit)),
  /** Calls `listener` with the token a server uses to start activities with a push, on iOS 17.2 and later. */
  addPushToStartTokenListener: listeners<[token: string]>((emit) => NativeLiveActivities.setOnPushToStartToken(emit)),
  /** Calls `listener` when an activity's status changes, including when the user dismisses it. */
  addStatusListener: listeners<[id: string, status: LiveActivityStatus]>((emit) => NativeLiveActivities.setOnStatusChange(emit)),
}

declare global {
  /** The latest widgets bundle on the dev server, which the dev client sets. */
  var __nitroUIWidgetsDevBundle: string | undefined
  var __nitroUIWidgetsInstallDevBundle: ((url: string) => void) | undefined
  /** Parameter options recorded by `Widgets.setParameterOptions` / `setEntityOptions` in dev mode. */
  var __nitroUIWidgetParameterOptions: Record<string, Record<string, ReadonlyArray<{ value: string; title: string }>>> | undefined
  /** Dispatches preview action events to in-app `Widgets.addActionListener` subscribers in dev mode. */
  var __nitroUIWidgetDispatchAction: ((event: WidgetActionEvent) => void) | undefined
}

function recordDevParameterOptions(kind: string, parameter: string, options: ReadonlyArray<{ value: string; title: string }>): void {
  const store = globalThis.__nitroUIWidgetParameterOptions ?? {}
  const byKind = store[kind] ?? {}
  byKind[parameter] = options
  store[kind] = byKind
  globalThis.__nitroUIWidgetParameterOptions = store
}

if (__DEV__) {
  globalThis.__nitroUIWidgetDispatchAction = (event) => {
    for (const each of actionListeners) each(event)
  }
}

// Hot reload: `nitro-ui start` rebuilds the widgets when they change, and the dev client hands the
// bundle's URL here. The app copies it into the App Group, where the debug extension loads it.
if (__DEV__ && Platform.OS === 'ios') {
  const install = (url: string) => {
    NativeWidgets.installDevBundle(url).catch((error: unknown) => console.warn('Widgets hot reload failed:', error))
  }
  globalThis.__nitroUIWidgetsInstallDevBundle = install
  if (globalThis.__nitroUIWidgetsDevBundle !== undefined) install(globalThis.__nitroUIWidgetsDevBundle)
}
