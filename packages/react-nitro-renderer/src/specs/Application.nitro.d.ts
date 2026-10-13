import { iOS, type HybridObject } from 'nitro-modules'
import type { WindowScene } from './WindowScene.nitro'
import type { Window } from './Window.nitro'
import type { ViewController } from './ViewController.nitro'

// Packing those factory methods behind `Application` can make our
// lifes easier for Android in the future (because of `Context`)
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridApplication',
  },
})
export declare class Application extends HybridObject {
  public constructor()

  createViewController(): ViewController
  createWindow(scene: WindowScene, viewController: ViewController): Window
  registerRoot(onSceneCreated: (scene: WindowScene) => Window): void

  reloadRuntime(): void
}
