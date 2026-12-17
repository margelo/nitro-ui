export { Box, Button, Capsule, Chart, Circle, Column, DateText, Divider, Gauge, Icon, Image, Link, ProgressBar, ProgressRing, Rectangle, Row, Spacer, Text, Toggle } from './components'
export type {
  BoxAlignment,
  BoxProps,
  ButtonProps,
  ChartPoint,
  ChartProps,
  DividerProps,
  GaugeProps,
  ImageProps,
  ImageSource,
  ProgressProps,
  RectangleProps,
  RenderingMode,
  ShapeProps,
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
export { defineWidget } from './defineWidget'
export type { WidgetActionEvent } from './actions'
export type { LocalizedString, Timeline, TimelineEntry, Widget, WidgetActionHandler, WidgetConfiguration, WidgetDefinition, WidgetParameter, WidgetRenderContext } from './defineWidget'
export type { PlacedWidget, WidgetContext, WidgetFamily, WidgetSize } from './specs/WidgetProvider.nitro'
// Types of `fetch` and the other networking globals, which the bundler installs when a widget uses them.
import type {} from 'nitro-networking/globals'
import { Platform } from 'nitro-ui-core'
import { decodeActionEvent, type WidgetActionEvent } from './actions'
import { Widgets as NativeWidgets, type PlacedWidget } from './specs/WidgetProvider.nitro'

const actionListeners = new Set<(event: WidgetActionEvent) => void>()
let listeningForActions = false

/**
 * Shares data between the app and its widgets, and asks WidgetKit for new timelines.
 * Data lives in the App Group that `ios.appGroup` in app.json configures.
 */
export const Widgets = {
  reloadTimelines(kind: string): void {
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadTimelines(kind)
  },
  reloadAllTimelines(): void {
    if (Platform.OS !== 'ios') return
    NativeWidgets.reloadAllTimelines()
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
    if (Platform.OS !== 'ios') return
    const json = JSON.stringify(data)
    if (json === undefined) throw new Error(`Widget data for ${kind} must be JSON-serializable.`)
    NativeWidgets.setData(kind, json)
  },
  /**
   * Reads the data `setData` stored for a widget kind, or `undefined` if there is none. An older app
   * version may have stored it, so validate it, for example with zod, before use.
   */
  getData(kind: string): unknown {
    if (Platform.OS !== 'ios') return undefined
    const json = NativeWidgets.getData(kind)
    if (json === undefined) return undefined
    const data: unknown = JSON.parse(json)
    return data
  },
  /** Removes the data stored for a widget kind and reloads its timelines. */
  removeData(kind: string): void {
    if (Platform.OS !== 'ios') return
    NativeWidgets.removeData(kind)
  },
  /**
   * Downloads images into the App Group, where widgets draw them with `<Image source={{ key }} />`.
   * Widgets can't download images while they render, so preload them before reloading the widget.
   * Each image may be at most `maxBytes`, 500 KB by default.
   */
  async preloadImages(images: ReadonlyArray<{ key: string; url: string }>, options: { maxBytes?: number } = {}): Promise<void> {
    if (Platform.OS !== 'ios') return
    const maxBytes = options.maxBytes ?? 500_000
    await Promise.all(images.map((image) => NativeWidgets.preloadImage(image.key, image.url, maxBytes)))
  },
  /** Removes a preloaded image. */
  removeImage(key: string): void {
    if (Platform.OS !== 'ios') return
    NativeWidgets.removeImage(key)
  },
  /**
   * Sets the choices of a widget's `dynamic` parameter, such as the user's lists or teams, and reloads
   * its timelines. Edit Widget lists them in this order, and the first is the default.
   */
  setParameterOptions(kind: string, parameter: string, options: ReadonlyArray<{ value: string; title: string }>): void {
    if (Platform.OS !== 'ios') return
    const json = JSON.stringify(options.map((option) => ({ value: option.value, title: option.title })))
    NativeWidgets.setParameterOptions(kind, parameter, json)
  },
  /**
   * Calls `listener` with each action a widget `Button` or `Toggle` ran, after the widget's own handler.
   * Actions that ran while the app wasn't running arrive when it next listens or becomes active.
   * Returns a function that removes the listener.
   */
  addActionListener(listener: (event: WidgetActionEvent) => void): () => void {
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
    if (Platform.OS !== 'ios') return []
    return await NativeWidgets.getPlacedWidgets()
  },
}
