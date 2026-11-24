import { registerView, viewPropsSetters, type ColorValue, type ViewProps } from 'react-nitro-renderer'
import type { LiquidGlassView } from './LiquidGlassView'
import { NativeLiquidGlassContainerView } from './specs/NativeLiquidGlassContainerView.nitro'

/** Props for a {@link LiquidGlassContainerView}. */
export interface LiquidGlassContainerViewProps extends ViewProps<ColorValue> {
  /** The distance between glass elements at which they begin to merge. Defaults to `0`. */
  spacing?: number
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    LiquidGlassContainerView: { view: NativeLiquidGlassContainerView; props: LiquidGlassContainerViewProps }
  }
}

/** Renders its {@link LiquidGlassView} children into a combined effect on iOS 26 and later. Elsewhere it renders as a plain view. */
export const LiquidGlassContainerView = registerView('LiquidGlassContainerView', () => new NativeLiquidGlassContainerView(), {
  ...viewPropsSetters,
  spacing: (view, spacing) => { view.spacing = spacing ?? 0 },
})
