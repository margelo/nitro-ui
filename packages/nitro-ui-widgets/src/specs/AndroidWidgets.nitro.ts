import { Android, type HybridObject } from 'nitro-core'

export * from '#nitro/AndroidWidgets'

/** A widget the user placed on Android, with its appWidgetId and current size in dp. */
export interface AndroidPlacedWidget {
  id: number
  kind: string
  width: number
  height: number
}

/**
 * Android widgets, drawn with Jetpack Glance. The app's runtime renders timelines, because Android
 * widgets live in the app's process, and native code draws the entry for the current time.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridAndroidWidgets' } })
export declare class AndroidWidgets extends HybridObject {
  /** Stores a kind's rendered timelines as JSON and redraws its placed widgets. */
  static setTimelines(kind: string, json: string): void
  /** Stores rendered timelines for a specific placed widget instance (`appWidgetId`) and redraws it. */
  static setWidgetTimelines(kind: string, widgetId: number, json: string): void
  /** Stores dynamic parameter choices for a widget kind, shown by Android's configuration Activity. */
  static setParameterOptions(kind: string, parameter: string, json: string): void
  /** Returns the JSON configuration saved for a placed widget instance, or `undefined` if unconfigured. */
  static getWidgetConfiguration(kind: string, widgetId: number): string | undefined
  /** Calls `listener` when Android asks for a kind's timeline, such as when the user places a widget. */
  static setOnUpdateRequest(listener: (kind: string) => void): void
  /** Calls `listener` with each `Button` or `Toggle` action, as JSON `{ kind, action, value }`, including ones from before. */
  static setOnAction(listener: (json: string) => void): void
  static setData(kind: string, json: string): void
  static getData(kind: string): string | undefined
  static removeData(kind: string): void
  /** The directory preloaded images go in. */
  static getImagesDirectory(): string
  /** The app's URL scheme from app.json, if configured. */
  static getURLScheme(): string | undefined
  static preloadImage(key: string, url: string, maxBytes: number): Promise<void>
  static removeImage(key: string): void
  static getPlacedWidgets(): AndroidPlacedWidget[]
  /** Whether the active launcher supports pinning widgets from inside the app. */
  static isPinSupported(): boolean
  /** Prompts the launcher to pin the widget of `kind` onto the Home Screen. */
  static requestPin(kind: string): Promise<boolean>
  /** Pushes a live rendered Glance preview into Android 15+'s widget picker (`AppWidgetManager.setWidgetPreview`). */
  static updatePreview(kind: string): Promise<boolean>
}
