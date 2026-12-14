import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { ListenerSubscription } from 'nitro-ui-renderer'

export * from '#nitro/NavigationTabs'

/** When the tab bar shrinks to leave more room for the content, as UIKit's `UITabBarController.MinimizeBehavior`. */
export type TabBarMinimizeBehavior = 'automatic' | 'never' | 'onScrollDown' | 'onScrollUp'

/** Native host for the screens and the bottom accessory rendered by the bottom tab navigator. */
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
  /** Whether the tabs show a `NavigationTabsAccessory` child: on Android, and on iOS 26 and later. */
  readonly supportsBottomAccessory: boolean
  /**
   * When the tab bar minimizes on iOS 26 and later, following the scroll view the user scrolls in the selected tab.
   * Ignored elsewhere. Defaults to `automatic`.
   */
  tabBarMinimizeBehavior: TabBarMinimizeBehavior
  /** Observes the index of a tab the user selects in the native tab bar. */
  addOnTabSelectedListener(listener: (index: number) => void): ListenerSubscription
}
