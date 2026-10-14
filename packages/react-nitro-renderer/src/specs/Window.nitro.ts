import { iOS, type HybridObject } from 'nitro-modules'
import type { Screen } from './Screen.nitro'
import type { ViewController } from './ViewController.nitro'
import type { WindowScene } from './WindowScene.nitro'

export * from '#nitro/Window'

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
}
