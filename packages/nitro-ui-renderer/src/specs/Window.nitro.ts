import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'
import type { Screen } from './Screen.nitro'
import type { Size } from './Size'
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
  /** Current window dimensions in points. */
  readonly size: Size
  /**
   * Observes changes to this window's size, in points.
   * Remove the returned subscription when observation is no longer needed.
   * @throws On iOS, if this window was not created by NitroUI (for example, a system window from {@linkcode WindowScene.windows}).
   */
  addOnSizeChangedListener(listener: (size: Size) => void): ListenerSubscription
  makeKeyAndVisible(): void

  /**
   * Keeps the native launch screen visible during initial content setup.
   * Call before rendering the app, then call {@linkcode hideSplashScreen} when ready.
   *
   * iOS overlays the bundled storyboard named by resourceName, without an extension.
   * Android holds the system starting window configured by the Activity's launch
   * theme. resourceName is ignored on Android; no second overlay is created.
   * Android only supports this during initial startup, before the first content draw.
   * @throws On iOS, if the storyboard is missing or has no initial view controller.
   */
  showSplashScreen(resourceName: string): void

  /**
   * Releases the launch screen once the content you want to reveal is ready.
   * Android also waits for native layout, including queued List cell updates.
   * iOS lays out the committed hierarchy; signal from a mounted row if needed.
   * Neither platform waits for future React commits or remote images.
   * There is no minimum duration or added fade; Android controls its system transition.
   * @see {@linkcode showSplashScreen}
   */
  hideSplashScreen(): void
}
