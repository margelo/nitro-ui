import { Keyboard as NativeKeyboard, type KeyboardDismissOptions } from './specs/Keyboard.nitro'

export type { KeyboardDismissOptions }

const nativeKeyboard = new NativeKeyboard()

export const Keyboard = {
  /** Hides the software keyboard and resolves once the dismissal finishes. */
  dismiss(options?: KeyboardDismissOptions): Promise<void> {
    return nativeKeyboard.dismiss(options)
  },
}
