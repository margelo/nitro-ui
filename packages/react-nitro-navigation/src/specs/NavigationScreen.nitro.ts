import { iOS } from 'nitro-core'
import type { View, ViewController } from 'react-nitro-renderer/hybrids'

export * from '#nitro/NavigationScreen'

/** A React host view whose native placement is managed by the stack controller. */
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationScreen' },
})
export declare class NavigationScreen extends View {
  public constructor()
  /** The controller hosting this screen's children. */
  readonly viewController: ViewController
  /** The native navigation bar title. */
  title: string | undefined
}
