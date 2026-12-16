import { Android, iOS } from 'nitro-core'
import type { View } from 'nitro-ui-renderer/hybrids'
import type { ListenerSubscription } from 'nitro-ui-renderer'

export * from '#nitro/NavigationTabsAccessory'

/**
 * Where the tab bar shows its accessory: above the bar (`regular`), or beside the bar after it has
 * minimized on iOS 26 and later (`inline`).
 */
export type TabsAccessoryPlacement = 'regular' | 'inline'

/**
 * A view the bottom tab navigator shows with its tab bar: UIKit's bottom accessory on iOS 26 and later,
 * and a view directly above the tab bar on Android, where the tab screens end above it.
 * Earlier iOS versions have none: see `NavigationTabs.supportsBottomAccessory`.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationTabsAccessory' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationTabsAccessory' },
})
export declare class NavigationTabsAccessory extends View {
  public constructor()
  /**
   * Whether the system sets the accessory's size, as UIKit does. Its content then fills the size from
   * {@linkcode View.getFrame}. On Android the height of the content is the height of the accessory.
   */
  readonly isSystemSized: boolean
  /** Where the tab bar shows the accessory. */
  readonly placement: TabsAccessoryPlacement
  /**
   * Observes changes to {@linkcode placement} and to the size the system gives the accessory.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnChangeListener(listener: () => void): ListenerSubscription
}
