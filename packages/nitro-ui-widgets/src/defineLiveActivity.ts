import { createSwiftUITree, serializeSwiftUIColor, type SwiftUITree } from 'nitro-ui-swiftui'
import { decodeAction } from './actions'
import type { WidgetColor } from './components'
import type { WidgetActionHandler } from './defineWidget'
import type { JSXElement } from './jsx-runtime'
import type { LiveActivityFamily, LiveActivityTrees } from './specs/LiveActivities.nitro'
import { absoluteURL } from './urls'

/** Context passed when rendering a Live Activity. */
export interface LiveActivityRenderContext {
  isStale: boolean
  /** `'medium'` on the iOS Lock Screen, `'small'` on Apple Watch Smart Stack / CarPlay (iOS 18+). */
  family: LiveActivityFamily
  /** True when the device is in Always-On Display dimmed mode. */
  isLuminanceReduced: boolean
}

/** The views of a Live Activity. Regions you leave out stay empty. */
export interface LiveActivityViews {
  /** The Lock Screen and notification banner, and the expanded island on devices without one. */
  lockScreen: JSXElement
  /** The Dynamic Island when it is compact, beside the camera. */
  compact?: { leading?: JSXElement; trailing?: JSXElement }
  /** The Dynamic Island when another activity shares it. Defaults to `compact.leading`. */
  minimal?: JSXElement
  /** The Dynamic Island when the user long-presses it. */
  expanded?: { leading?: JSXElement; trailing?: JSXElement; center?: JSXElement; bottom?: JSXElement }
  /** Opened when the activity is tapped: absolute, or a path when app.json sets `scheme`. */
  url?: string
  /** Tints the Dynamic Island's outline. */
  keylineTint?: WidgetColor
  /** The Lock Screen background. */
  background?: WidgetColor
  /** Foreground color for system action buttons on the Lock Screen banner. */
  systemActionForegroundColor?: WidgetColor
}

export interface LiveActivityDefinition<Attributes, State> {
  /** Matches the kind the app passes to `LiveActivities.start`. */
  kind: string
  /**
   * Checks the JSON the app or a push sent, since any app or server version may have sent it.
   * Throw when it doesn't fit, and the activity shows nothing rather than wrong data.
   */
  parse(json: { attributes: unknown; state: unknown }): { attributes: Attributes; state: State }
  /** Renders every region. Runs synchronously while iOS draws, so it can't wait for I/O. */
  render(attributes: Attributes, state: State, context: LiveActivityRenderContext): LiveActivityViews
  /**
   * Handlers for interactive `Button` and `Toggle` controls inside Live Activity regions (iOS 17+).
   * Actions also emit to the app's `Widgets.addActionListener`.
   */
  actions?: Readonly<Record<string, WidgetActionHandler>>
}

/** A Live Activity with its data types erased, so the extension can hold several. */
export interface LiveActivity {
  kind: string
  render(attributes: string, state: string, isStale: boolean, family: LiveActivityFamily, isLuminanceReduced: boolean): LiveActivityTrees
  /** Describes the Live Activity as JSX views before platform conversion. Android Live Updates use this. */
  describe(attributes: string, state: string, isStale: boolean): LiveActivityViews
  perform(action: string, value: boolean | undefined): Promise<void>
}

function tree(element: JSXElement | undefined): SwiftUITree | undefined {
  return element === undefined ? undefined : createSwiftUITree(element)
}

/**
 * Declares a Live Activity, in a `*.activity.tsx` file next to the widgets. The app starts it with
 * `LiveActivities.start`, and the widget extension's JavaScript renders it.
 */
export function defineLiveActivity<Attributes, State>(definition: LiveActivityDefinition<Attributes, State>): LiveActivity {
  return {
    kind: definition.kind,
    async perform(json, value) {
      const action = decodeAction(json)
      const handler = definition.actions?.[action.name]
      if (handler === undefined) return
      await handler({ payload: action.payload, value: value })
    },
    describe(attributesJSON, stateJSON, isStale) {
      const data = definition.parse({ attributes: JSON.parse(attributesJSON), state: JSON.parse(stateJSON) })
      return definition.render(data.attributes, data.state, {
        isStale: isStale,
        family: 'medium',
        isLuminanceReduced: false,
      })
    },
    render(attributesJSON, stateJSON, isStale, family, isLuminanceReduced) {
      const data = definition.parse({ attributes: JSON.parse(attributesJSON), state: JSON.parse(stateJSON) })
      const views = definition.render(data.attributes, data.state, {
        isStale: isStale,
        family: family,
        isLuminanceReduced: isLuminanceReduced,
      })
      return {
        lockScreen: createSwiftUITree(views.lockScreen),
        compactLeading: tree(views.compact?.leading),
        compactTrailing: tree(views.compact?.trailing),
        minimal: tree(views.minimal),
        expandedLeading: tree(views.expanded?.leading),
        expandedTrailing: tree(views.expanded?.trailing),
        expandedCenter: tree(views.expanded?.center),
        expandedBottom: tree(views.expanded?.bottom),
        url: views.url === undefined ? undefined : absoluteURL(views.url, `The ${definition.kind} Live Activity`),
        keylineTint: views.keylineTint === undefined ? undefined : serializeSwiftUIColor(views.keylineTint),
        background: views.background === undefined ? undefined : serializeSwiftUIColor(views.background),
        systemActionForegroundColor:
          views.systemActionForegroundColor === undefined ? undefined : serializeSwiftUIColor(views.systemActionForegroundColor),
      }
    },
  }
}
