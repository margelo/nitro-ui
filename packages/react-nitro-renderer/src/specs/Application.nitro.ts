import { iOS, type HybridObject } from 'nitro-modules'
import type { WindowScene } from './WindowScene.nitro'
import type { Window } from './Window.nitro'

export * from '#nitro/Application'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridApplication',
  },
})
export declare class Application extends HybridObject {
  static registerRoot(onSceneCreated: (scene: WindowScene) => Window): void

  static reloadRuntime(): void
}
