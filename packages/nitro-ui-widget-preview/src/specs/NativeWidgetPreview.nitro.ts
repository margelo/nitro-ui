import { iOS } from 'nitro-core'
import type { View } from 'nitro-ui-renderer/hybrids'
import type { SwiftUITree } from 'nitro-ui-swiftui'

export * from '#nitro/NativeWidgetPreview'

/** Draws a SwiftUI tree that a widget rendered, the way WidgetKit would, inside the app. */
@iOS({ language: 'swift', implementation: { className: 'HybridNativeWidgetPreview' } })
export declare class NativeWidgetPreview extends View {
  public constructor()
  tree: SwiftUITree | undefined
  /** The widget's container background, as a widget color such as `#RRGGBB` or `background`. */
  widgetBackground: string | undefined
  /** Draws the content redacted, like a placeholder. */
  redacted: boolean
  /** Rounds the corners like the home screen does. */
  continuousCornerRadius: number
  /** Insets content inside the preview, matching WidgetKit's margins per family. */
  contentPadding: number
}
