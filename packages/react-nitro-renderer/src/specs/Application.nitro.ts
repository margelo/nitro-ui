import { iOS, type HybridObject } from 'nitro-core'
import type { WindowScene } from './WindowScene.nitro'
import type { Window } from './Window.nitro'
import type { View } from './View.nitro'

export * from '#nitro/Application'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridApplication',
  },
})
export declare class Application extends HybridObject {
  static createView(): View

  static registerRoot(onSceneCreated: (scene: WindowScene) => Window): void

  static reloadRuntime(): void
}
