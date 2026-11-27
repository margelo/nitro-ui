import { Android, iOS } from 'nitro-core'
import type { Image, ImageLoader, View, ViewController } from 'react-nitro-renderer/hybrids'

export * from '#nitro/NavigationScreen'

/** An image shown in the native tab bar. */
export type TabBarImage = Image | ImageLoader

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
  /** Whether the stack shows its navigation bar for this screen. */
  headerShown: boolean
  /** Called instead of the default stack action when Android delivers system Back to this screen. */
  onAndroidBackPress?: () => void
  /** The native navigation bar title. */
  title: string | undefined
  /** Identifies the view pair used when entering and leaving this screen. */
  sharedElementId: string | undefined
  /** The native tab bar image. */
  tabBarImage: TabBarImage | undefined
  /** The SF Symbol shown in the native tab bar on iOS, in place of {@linkcode tabBarImage}. */
  tabBarSFSymbol: string | undefined
  /** Text shown in a badge on the native tab bar icon. */
  tabBarBadge: string | undefined
}
