import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'react-nitro-renderer/hybrids'
import type { ListenerSubscription } from 'react-nitro-renderer'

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
  /** Observes the number of screens removed by a completed native back action. */
  addOnPopListener(listener: (count: number) => void): ListenerSubscription
}
