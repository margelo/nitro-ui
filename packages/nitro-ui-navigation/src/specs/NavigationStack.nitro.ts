import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { ListenerSubscription } from 'nitro-ui-renderer'

export * from '#nitro/NavigationStack'

/** Native host for the screens rendered by the stack navigator. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationStack' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationStack' },
})
export declare class NavigationStack extends View {
  public constructor()
  /** Embeds the stack controller in its enclosing screen controller. */
  attachTo(parent: ViewController): void
  /** Removes the stack controller from its parent. */
  removeFromParent(): void
  /**
   * Observes native back actions with the number of screens they remove. The screens are already gone, unless one
   * of them sets `preventNativeDismiss`: then they stay until React removes them.
   */
  addOnPopListener(listener: (count: number) => void): ListenerSubscription
}
