import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'react-nitro-renderer/hybrids'
import type { ListenerSubscription } from 'react-nitro-renderer'

export * from '#nitro/NavigationTabs'

/** Native host for the screens rendered by the bottom tab navigator. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationTabs' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationTabs' },
})
export declare class NavigationTabs extends View {
  public constructor()
  /** Embeds the tab controller in its enclosing screen controller. */
  attachTo(parent: ViewController): void
  /** Removes the tab controller from its parent. */
  removeFromParent(): void
  /** The index of the selected tab. */
  selectedIndex: number
  /** Observes the index of a tab the user selects in the native tab bar. */
  addOnTabSelectedListener(listener: (index: number) => void): ListenerSubscription
}
