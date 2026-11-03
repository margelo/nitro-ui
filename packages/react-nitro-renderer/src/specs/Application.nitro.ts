import { Android, iOS, type HybridObject } from 'nitro-core'
import type { WindowScene } from './WindowScene.nitro'
import type { Window } from './Window.nitro'
import type { View } from './View.nitro'
import type { TextInput } from './TextInput/TextInput.nitro'

export * from '#nitro/Application'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridApplication' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridApplication',
  },
})
export declare class Application extends HybridObject {
  static createView(): View

  /** Creates an editable view. Multiline inputs wrap and scroll vertically. */
  static createTextInput(multiline: boolean): TextInput

  static registerRoot(onSceneCreated: (scene: WindowScene) => Window): void

  static reloadRuntime(): void
}
