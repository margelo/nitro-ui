import { useSyncExternalStore } from 'react'
import { Appearance, type ColorSchemeName } from '../Appearance'

function subscribe(onChange: () => void): () => void {
  const subscription = Appearance.addOnColorSchemeChangedListener(onChange)
  return subscription.remove
}

/** Returns the color scheme the app uses and subscribes to changes. */
export function useColorScheme(): ColorSchemeName {
  return useSyncExternalStore(subscribe, Appearance.getColorScheme)
}
