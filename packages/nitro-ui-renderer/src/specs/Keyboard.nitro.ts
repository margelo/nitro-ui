import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Keyboard'

export interface KeyboardDismissOptions {
  /** Animate the dismissal when supported by the platform. Defaults to `true`. */
  animated?: boolean
  /** Keep the active text input focused. Defaults to `false`. */
  keepFocus?: boolean
}

@Android({ language: 'kotlin', implementation: { className: 'HybridKeyboard' } })
@iOS({ language: 'swift', implementation: { className: 'HybridKeyboard' } })
export declare class Keyboard extends HybridObject {
  public constructor()

  dismiss(options?: KeyboardDismissOptions): Promise<void>
}
