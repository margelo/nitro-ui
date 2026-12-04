import { useSyncExternalStore } from 'react'
import { getTaskColorScheme, subscribeToColorScheme, type ColorSchemeName } from '../Appearance'

/** Returns the color scheme the app uses and subscribes to changes. */
export function useColorScheme(): ColorSchemeName {
  return useSyncExternalStore(subscribeToColorScheme, getTaskColorScheme)
}
