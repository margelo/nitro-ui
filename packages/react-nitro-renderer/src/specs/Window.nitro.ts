import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Screen } from './Screen.nitro'
import type { ViewController } from './ViewController.nitro'
import type { WindowScene } from './WindowScene.nitro'

export * from '#nitro/Window'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridWindow' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridWindow',
  },
  protocolConformances: [{ protocol: 'Window' }],
})
export declare class Window extends HybridObject {
  public constructor(scene: WindowScene, rootViewController: ViewController)

  readonly screen: Screen
  makeKeyAndVisible(): void

  /**
   * Covers this window with a bundled native splash screen until
   * {@linkcode hideSplashScreen} is called. Call before rendering the app.
   *
   * Use the same resource name on both platforms: an iOS storyboard with an
   * initial view controller and an Android layout resource, without extensions.
   * Configure the operating system's launch screen separately with matching art.
   * Showing the same resource again is idempotent; another resource replaces it.
   * @throws If the native resource is missing or invalid.
   */
  showSplashScreen(resourceName: string): void

  /**
   * Reveals the app without a delay or fade animation.
   * Call from a layout effect once the content you want to reveal is ready.
   * Does not flush pending List updates or wait for asynchronous content.
   * Does nothing when no splash screen is visible.
   * @see {@linkcode showSplashScreen}
   */
  hideSplashScreen(): void
}
