import { iOS, type HybridObject } from 'nitro-core'
import type { ViewController } from './ViewController.nitro'
import type { Window } from './Window.nitro'
import type { WindowScene } from './WindowScene.nitro'

export * from '#nitro/AppWindowFactory'

@iOS({ language: 'swift', implementation: { className: 'HybridAppWindowFactory' } })
export declare class AppWindowFactory extends HybridObject {
  static create(scene: WindowScene, mount: (controller: ViewController) => () => void): Window
}
