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
}
