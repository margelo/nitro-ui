import { createSwiftUITree, type SwiftUITree } from 'nitro-ui-swiftui'
import type { WidgetColor } from './components'
import type { JSXElement } from './jsx-runtime'
import type { LiveActivityTrees } from './specs/LiveActivities.nitro'
import { absoluteURL } from './urls'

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
  render(attributes: Attributes, state: State, context: { isStale: boolean }): LiveActivityViews
}

/** A Live Activity with its data types erased, so the extension can hold several. */
export interface LiveActivity {
  kind: string
  render(attributes: string, state: string, isStale: boolean): LiveActivityTrees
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
    render(attributesJSON, stateJSON, isStale) {
      const data = definition.parse({ attributes: JSON.parse(attributesJSON), state: JSON.parse(stateJSON) })
      const views = definition.render(data.attributes, data.state, { isStale: isStale })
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
        keylineTint: views.keylineTint,
        background: views.background,
      }
    },
  }
}
