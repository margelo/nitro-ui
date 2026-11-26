import { Appearance as NativeAppearance, type ColorSchemeName, type ColorSchemeOverride } from './specs/Appearance.nitro'
import type { ListenerSubscription } from './specs/ListenerSubscription'

export type { ColorSchemeName, ColorSchemeOverride }

const nativeAppearance = new NativeAppearance()

export const Appearance = {
  /**
   * Returns the color scheme the app uses, following the system setting.
   * Prefer {@linkcode useColorScheme} in components.
   * @throws On iOS, before the app's first window is created.
   */
  getColorScheme(): ColorSchemeName {
    return nativeAppearance.getColorScheme()
  },

  /**
   * Calls {@linkcode listener} when the color scheme changes.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnColorSchemeChangedListener(listener: (colorScheme: ColorSchemeName) => void): ListenerSubscription {
    return nativeAppearance.addOnColorSchemeChangedListener(listener)
  },

  /**
   * Forces a light or dark interface, or follows the system setting again with `'auto'`.
   * The choice lasts until the app process ends.
   */
  setColorScheme(colorScheme: ColorSchemeOverride): void {
    nativeAppearance.setColorScheme(colorScheme)
  },
}
