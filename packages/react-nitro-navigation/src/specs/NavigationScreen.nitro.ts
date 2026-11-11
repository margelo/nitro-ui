import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'react-nitro-renderer/hybrids'

export * from '#nitro/NavigationScreen'

/** A React host view whose native placement is managed by the stack controller. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationScreen' },
})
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
  /** Identifies the view pair used when entering and leaving this screen. */
  sharedElementId: string | undefined
}
