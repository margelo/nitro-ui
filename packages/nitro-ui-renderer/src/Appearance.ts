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
    taskColorScheme = undefined
    nativeAppearance.setColorScheme(colorScheme)
  },
}

// Components using useColorScheme read the scheme several times per render and subscribe as they
// mount. The native value changes only between JavaScript tasks or through setColorScheme, so they
// share one read per task and one native listener.
let taskColorScheme: ColorSchemeName | undefined
const colorSchemeSubscribers = new Set<() => void>()
let colorSchemeSubscription: ListenerSubscription | undefined

function clearTaskColorScheme(): void {
  taskColorScheme = undefined
}

/** Returns the color scheme, reading it from native once per JavaScript task. */
export function getTaskColorScheme(): ColorSchemeName {
  if (taskColorScheme === undefined) {
    taskColorScheme = nativeAppearance.getColorScheme()
    queueMicrotask(clearTaskColorScheme)
  }
  return taskColorScheme
}

/** Calls {@linkcode onChange} when the color scheme changes, sharing one native listener. */
export function subscribeToColorScheme(onChange: () => void): () => void {
  colorSchemeSubscription ??= nativeAppearance.addOnColorSchemeChangedListener(() => {
    clearTaskColorScheme()
    for (const subscriber of [...colorSchemeSubscribers]) subscriber()
  })
  colorSchemeSubscribers.add(onChange)
  return () => {
    colorSchemeSubscribers.delete(onChange)
    if (colorSchemeSubscribers.size > 0) return
    colorSchemeSubscription?.remove()
    colorSchemeSubscription = undefined
  }
}
