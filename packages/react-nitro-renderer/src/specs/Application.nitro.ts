import { iOS, type HybridObject } from 'nitro-modules'
import type { WindowScene } from './WindowScene.nitro'
import type { Window } from './Window.nitro'
import type { ViewController } from './ViewController.nitro'

export * from '#nitro/Application'

// Packing those factory methods behind `Application` can make our
// lifes easier for Android in the future (because of `Context`)
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridApplication',
  },
})
export declare class Application extends HybridObject {
  static createViewController(): ViewController
  static createWindow(scene: WindowScene, viewController: ViewController): Window
  static registerRoot(onSceneCreated: (scene: WindowScene) => Window): void

  static reloadRuntime(): void
}
