import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'

export * from '#nitro/Appearance'

export type ColorSchemeName = 'light' | 'dark'
export type ColorSchemeOverride = ColorSchemeName | 'auto'

/** Reports whether the app uses a light or dark interface. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridAppearance' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridAppearance',
  },
})
export declare class Appearance extends HybridObject {
  public constructor()

  /**
   * Returns the color scheme the app uses, following the system setting.
   * @throws On iOS, before the app's first window is created.
   */
  getColorScheme(): ColorSchemeName
  /**
   * Observes changes to the color scheme.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnColorSchemeChangedListener(listener: (colorScheme: ColorSchemeName) => void): ListenerSubscription
  /** Forces a light or dark interface, or follows the system setting again with `'auto'`. */
  setColorScheme(colorScheme: ColorSchemeOverride): void
}
