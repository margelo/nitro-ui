import { Android, type HybridObject } from 'nitro-core'

export * from '#nitro/AndroidWidgets'

/** A widget the user placed on Android, with its appWidgetId and current size in dp. */
export interface AndroidPlacedWidget {
  id: number
  kind: string
  width: number
  height: number
}

export type AndroidLiveActivityStatus = 'active' | 'ended' | 'dismissed' | 'stale'

/** A running or ended Android Live Update notification representing a Live Activity. */
export interface AndroidLiveActivityRecord {
  id: string
  kind: string
  status: AndroidLiveActivityStatus
  attributes: string
  state: string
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
  /** Current Android environment as JSON `{ locale, layoutDirection, timeZone, uses24HourClock, colorScheme }`. */
  static getEnvironmentJson(): string
  static preloadImage(key: string, url: string, maxBytes: number): Promise<void>
  static removeImage(key: string): void
  static getPlacedWidgets(): AndroidPlacedWidget[]
  /** Whether the active launcher supports pinning widgets from inside the app. */
  static isPinSupported(): boolean
  /** Prompts the launcher to pin the widget of `kind` onto the Home Screen. */
  static requestPin(kind: string): Promise<boolean>
  /** Pushes a live rendered Glance preview into Android 15+'s widget picker (`AppWidgetManager.setWidgetPreview`). */
  static updatePreview(kind: string): Promise<boolean>
  /** Stores rendered Quick Settings Tile state JSON for a control and refreshes its TileService. */
  static setControlState(kind: string, json: string): void
  /** Reads the saved parameter configuration JSON for a configurable Quick Settings Tile, if any. */
  static getControlConfiguration(kind: string): string | undefined
  /** Calls `listener` when Android's Quick Settings TileService requests fresh state for `kind`. */
  static setOnControlRequest(listener: (kind: string) => void): void
  /** Calls `listener` when the user taps an Android Quick Settings Tile (`{ kind, value }`). */
  static setOnControlPerform(listener: (json: string) => void): void
  /** Whether app notifications (required for Android Live Updates) are currently enabled. */
  static areLiveActivitiesEnabled(): boolean
  /** Starts an ongoing progress notification (Android 16 ProgressStyle when available) for a Live Activity. */
  static startLiveActivity(
    kind: string,
    title: string,
    subtitle: string,
    progress: number,
    maxProgress: number,
    accentColor: string | undefined,
    url: string | undefined,
    actionsJson: string | undefined,
    attributesJson: string,
    stateJson: string
  ): string
  /** Updates an existing Android Live Update notification. */
  static updateLiveActivity(
    id: string,
    title: string,
    subtitle: string,
    progress: number,
    maxProgress: number,
    actionsJson: string | undefined,
    stateJson: string,
    alertTitle: string | undefined,
    alertBody: string | undefined
  ): void
  /** Ends an Android Live Update notification, dismissing immediately or leaving as swipeable. */
  static endLiveActivity(id: string, stateJson: string | undefined, immediate: boolean): void
  /** Lists active and recently ended Android Live Update records. */
  static listLiveActivities(): AndroidLiveActivityRecord[]
}
