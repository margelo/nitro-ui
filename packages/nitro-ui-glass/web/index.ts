import { HybridObject, registerHybridClass, type StaticMembers } from 'nitro-ui-web'
import { WebView } from 'nitro-ui-renderer/web'
import type { LiquidGlass } from '../src/specs/LiquidGlass.nitro'
import type { LiquidGlassColorScheme } from '../src/specs/LiquidGlassColorScheme'
import type { LiquidGlassEffect } from '../src/specs/LiquidGlassEffect'
import type { NativeLiquidGlassContainerView } from '../src/specs/NativeLiquidGlassContainerView.nitro'
import type { NativeLiquidGlassView } from '../src/specs/NativeLiquidGlassView.nitro'

class WebLiquidGlass extends HybridObject implements LiquidGlass {
  static readonly isSupported = false
}

// Browsers have no liquid glass material, so these render their children like plain views, as on Android.
class WebLiquidGlassView extends WebView implements NativeLiquidGlassView {
  effect: LiquidGlassEffect = 'regular'
  interactive = false
  tintColor: number | undefined
  colorScheme: LiquidGlassColorScheme = 'system'
  animated = true
  animationDuration: number | undefined
}

class WebLiquidGlassContainerView extends WebView implements NativeLiquidGlassContainerView {
  spacing = 0
}

registerHybridClass('glass.LiquidGlass', WebLiquidGlass satisfies StaticMembers<typeof LiquidGlass>)
registerHybridClass('glass.NativeLiquidGlassContainerView', WebLiquidGlassContainerView)
registerHybridClass('glass.NativeLiquidGlassView', WebLiquidGlassView)
