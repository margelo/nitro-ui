import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/ScrollView'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridScrollView' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridScrollView',
  },
})
export declare class ScrollView extends View {
  public constructor()

  /** Dismiss the keyboard when the user taps unused space in this scroll view. Defaults to false. */
  dismissKeyboardOnUnhandledTap: boolean
}
