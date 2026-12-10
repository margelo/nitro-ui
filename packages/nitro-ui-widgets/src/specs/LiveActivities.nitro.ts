import { iOS, type HybridObject } from 'nitro-core'
import type { SwiftUITree } from 'nitro-ui-swiftui'

export * from '#nitro/LiveActivityProvider'
export * from '#nitro/LiveActivities'

export type LiveActivityFamily = 'medium' | 'small'

/** The views of a Live Activity, for each place iOS shows it. */
export interface LiveActivityTrees {
  lockScreen: SwiftUITree
  compactLeading?: SwiftUITree
  compactTrailing?: SwiftUITree
  minimal?: SwiftUITree
  expandedLeading?: SwiftUITree
  expandedTrailing?: SwiftUITree
  expandedCenter?: SwiftUITree
  expandedBottom?: SwiftUITree
  /** An absolute URL the app opens when the activity is tapped. */
  url?: string
  /** Tints the Dynamic Island's outline. */
  keylineTint?: string
  /** The Lock Screen background. */
  background?: string
  /** Foreground color for system action buttons on the Lock Screen banner. */
  systemActionForegroundColor?: string
}

/**
 * Renders one Live Activity kind in the widget extension. The extension's JavaScript creates one per
 * activity, and SwiftUI calls it synchronously when it draws the activity.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridLiveActivityProvider' } })
export declare class LiveActivityProvider extends HybridObject {
  /**
   * @param kind Matches the kind the app starts activities with.
   * @param render Renders every region from the JSON the app passed as attributes and state.
   * @param action Performs a `Button` or `Toggle` action inside a Live Activity region.
   */
  public constructor(
    kind: string,
    render: (attributes: string, state: string, isStale: boolean, family: LiveActivityFamily, isLuminanceReduced: boolean) => LiveActivityTrees,
    action: (action: string, value: boolean | undefined) => Promise<void>,
  )

  readonly kind: string
}

export type LiveActivityStatus = 'active' | 'ended' | 'dismissed' | 'stale' | 'pending'

export interface LiveActivityInfo {
  id: string
  kind: string
  status: LiveActivityStatus
  /** The attributes the activity started with, as JSON. */
  attributes: string
  /** The latest state, as JSON. */
  state: string
}

export interface LiveActivityStartOptions {
  /** Milliseconds since the Unix epoch, after which the activity shows as stale. */
  staleDate?: number
  /** Orders activities when several run. Higher shows first. */
  relevanceScore?: number
  /** Asks APNs for a push token, so a server can update the activity. */
  push: boolean
}

export type LiveActivityDismissal = 'default' | 'immediate' | 'after'

/** Starts, updates and ends Live Activities from the app, with ActivityKit. */
@iOS({ language: 'swift', implementation: { className: 'HybridLiveActivities' } })
export declare class LiveActivities extends HybridObject {
  /** Whether the user allows Live Activities for the app. False before iOS 16.2. */
  static areEnabled(): boolean
  /** Starts an activity and returns its id. */
  static start(kind: string, attributes: string, state: string, options: LiveActivityStartOptions): string
  static update(id: string, state: string, staleDate: number | undefined, alertTitle: string | undefined, alertBody: string | undefined): Promise<void>
  static end(id: string, state: string | undefined, dismissal: LiveActivityDismissal, dismissalDate: number | undefined): Promise<void>
  static list(): LiveActivityInfo[]
  /** Calls `listener` with each activity's APNs push token, as hex, whenever it changes. */
  static setOnPushToken(listener: (id: string, token: string) => void): void
  /** Calls `listener` with the token a server uses to start activities with a push, on iOS 17.2 and later. */
  static setOnPushToStartToken(listener: (token: string) => void): void
  /** Calls `listener` when an activity's status changes, including when the user dismisses it. */
  static setOnStatusChange(listener: (id: string, status: LiveActivityStatus) => void): void
}
