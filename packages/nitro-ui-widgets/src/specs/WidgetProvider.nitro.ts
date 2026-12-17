import { iOS, type HybridObject } from 'nitro-core'
import type { SwiftUITree } from 'nitro-ui-swiftui'

export * from '#nitro/WidgetProvider'
export * from '#nitro/Widgets'

export type WidgetFamily = 'small' | 'medium' | 'large' | 'extraLarge' | 'accessoryCircular' | 'accessoryRectangular' | 'accessoryInline'

export type WidgetColorScheme = 'light' | 'dark'

/** Rendering mode reported by WidgetKit (`fullColor` on Home Screen, `accented` when tinted, `vibrant` on Lock Screen / StandBy). */
export type WidgetRenderingMode = 'fullColor' | 'accented' | 'vibrant'

/** Active text and layout direction reported by the host environment. */
export type WidgetLayoutDirection = 'ltr' | 'rtl'

/** A widget's size in points. */
export interface WidgetSize {
  width: number
  height: number
}

/** Describes the widget and live environment that a timeline, entry view, or placeholder renders for. */
export interface WidgetContext {
  family: WidgetFamily
  size: WidgetSize
  /** True in the widget gallery, where the timeline should return quickly. */
  isPreview: boolean
  /** The values the user chose in Edit Widget, by parameter name, as strings. Empty for widgets without parameters. */
  configuration: Record<string, string>
  /** Live color scheme (`light` or `dark`) when rendering a view for an active appearance variant. */
  colorScheme?: WidgetColorScheme
  /** Live widget rendering mode (`fullColor`, `accented`, or `vibrant`). */
  renderingMode?: WidgetRenderingMode
  /** Whether the host renders the widget's container background (`false` in StandBy or glass surfaces). */
  showsContainerBackground?: boolean
  /** Active layout direction (`ltr` or `rtl`). */
  layoutDirection?: WidgetLayoutDirection
  /** Current system BCP-47 locale identifier, such as `en-US`. */
  locale?: string
  /** Current system IANA time zone identifier, such as `America/New_York`. */
  timeZone?: string
  /** Whether the device's clock prefers 24-hour time formatting. */
  uses24HourClock?: boolean
}

/** Hints to Smart Stacks how relevant a timeline entry is and for how long. */
export interface WidgetEntryRelevance {
  score: number
  /** Duration in seconds for which the score applies. Defaults to 0. */
  duration?: number
}

export interface WidgetTimelineEntry {
  /** Milliseconds since the Unix epoch. */
  date: number
  /** Stable identifier passed to `WidgetProvider.render` inside `View.body` with live SwiftUI `@Environment`. */
  entryId: string
  /** An absolute URL the app opens when the widget is tapped while this entry shows. */
  url?: string
  /** Smart Stack relevance score for this entry. */
  relevance?: WidgetEntryRelevance
}

export type WidgetReloadPolicy = 'atEnd' | 'never' | 'after'

export interface WidgetTimeline {
  entries: WidgetTimelineEntry[]
  reloadPolicy: WidgetReloadPolicy
  /** Milliseconds since the Unix epoch. Required for the `after` policy. */
  reloadDate?: number
}

/**
 * Serves one widget kind to WidgetKit. The widget extension's JavaScript creates one per widget,
 * and native code calls back into it for timelines and placeholders.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridWidgetProvider' } })
export declare class WidgetProvider extends HybridObject {
  /**
   * @param kind Matches the kind declared to WidgetKit at build time.
   * @param timeline Produces timeline entry dates and caches entry data without pre-rendering views.
   * @param render Synchronously renders a cached timeline entry inside SwiftUI `View.body` with live `@Environment`.
   * @param placeholder Renders without I/O, for the redacted placeholder and the gallery.
   * @param savedEntries The entries of the last timeline that succeeded, for when a refresh fails. Empty without one.
   * @param action Performs a `Button` or `Toggle` action, as the JSON its view encoded, with a toggle's new value.
   */
  public constructor(
    kind: string,
    timeline: (context: WidgetContext) => Promise<WidgetTimeline>,
    render: (entryId: string, context: WidgetContext) => SwiftUITree | undefined,
    placeholder: (context: WidgetContext) => SwiftUITree,
    savedEntries: (context: WidgetContext) => WidgetTimelineEntry[],
    action: (action: string, value: boolean | undefined) => Promise<void>,
  )

  readonly kind: string
}

/** A widget the user placed, as WidgetKit reports it. */
export interface PlacedWidget {
  kind: string
  family: WidgetFamily
}

/** Shares data between the app and its widget extension, and asks WidgetKit to request new timelines. */
@iOS({ language: 'swift', implementation: { className: 'HybridWidgets' } })
export declare class Widgets extends HybridObject {
  static reloadTimelines(kind: string): void
  static reloadAllTimelines(): void
  /** Asks iOS 18 and later to read the control kind's state again. Does nothing before iOS 18. */
  static reloadControls(kind: string): void
  /** Asks iOS 18 and later to read every control's state again. */
  static reloadAllControls(): void
  /** Keeps a timeline's JSON in the extension's caches, replacing the one for the same kind and family. */
  static saveTimeline(kind: string, family: WidgetFamily, json: string): void
  /** Reads the JSON `saveTimeline` kept. */
  static getSavedTimeline(kind: string, family: WidgetFamily): string | undefined
  /** The App Group that `ios.appGroup` in app.json configures, or `undefined` without one. */
  static getAppGroup(): string | undefined
  /** Stores a JSON string for the widget kind in the App Group, then reloads that kind's timelines. */
  static setData(kind: string, json: string): void
  /** Reads the JSON string `setData` stored for the widget kind. */
  static getData(kind: string): string | undefined
  /** Removes the data stored for the widget kind, then reloads its timelines. */
  static removeData(kind: string): void
  /** The App Group's container directory, or `undefined` without an App Group. */
  static getAppGroupPath(): string | undefined
  /**
   * Downloads an image into the App Group, where widgets draw it with `<Image source={{ key }} />`.
   * Rejects for images over `maxBytes`, since widgets have little memory to decode them.
   */
  static preloadImage(key: string, url: string, maxBytes: number): Promise<void>
  /** Removes a preloaded image. */
  static removeImage(key: string): void
  /**
   * Sets the choices of a `dynamic` parameter, such as the user's teams, as JSON `[{ value, title }]`.
   * Stored in the App Group, where the Edit Widget sheet reads them. Reloads the kind's timelines.
   */
  static setParameterOptions(kind: string, parameter: string, json: string): void
  /**
   * Calls `listener` with each action a widget `Button` or `Toggle` performed, as JSON
   * `{ kind, action, value }` (where `action` is the JSON-encoded `{ name, payload }` string),
   * including ones performed while the app wasn't running. Replaces the previous listener, or
   * pauses draining when `undefined`.
   */
  static setOnAction(listener: ((json: string) => void) | undefined): void
  /**
   * Development only: downloads the widgets bundle from the dev server into the App Group, where debug
   * builds of the extension load it instead of their own copy, and reloads every widget.
   */
  static installDevBundle(url: string): Promise<void>
  /** The widgets the user placed, on the home screen, the Lock Screen or in StandBy. */
  static getPlacedWidgets(): Promise<PlacedWidget[]>
  /** Invalidates iOS 17+ Smart Stack widget recommendations so WidgetKit asks for fresh suggestions. */
  static invalidateRecommendations(): void
  /**
   * Calls `listener` with WidgetKit push token updates on iOS 26+ as JSON
   * `{ token, widgets: [{ kind, family }] }`, including ones recorded while the app wasn't running.
   */
  static setOnPushToken(listener: ((json: string) => void) | undefined): void
  /**
   * Calls `listener` with Control Center push token updates on iOS 18+ as JSON
   * `{ controls: [{ id, kind, token }] }`, including ones recorded while the app wasn't running.
   */
  static setOnControlPushToken(listener: ((json: string) => void) | undefined): void
}
