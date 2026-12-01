import { useSyncExternalStore } from 'react'
import type { ColorSchemeName, ColorSchemeOverride } from '../specs/Appearance.nitro'
import type { ListenerSubscription } from '../specs/ListenerSubscription'
import { reportCallbackError } from './gestures/GestureRecognizer'

export type { ColorSchemeName, ColorSchemeOverride }

const listeners = new Set<(colorScheme: ColorSchemeName) => void>()
let override: ColorSchemeOverride = 'auto'
let query: MediaQueryList | undefined
let current: ColorSchemeName | undefined

function systemScheme(): ColorSchemeName {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
  if (query === undefined) {
    query = window.matchMedia('(prefers-color-scheme: dark)')
    query.addEventListener('change', update)
  }
  return query.matches ? 'dark' : 'light'
}

function resolve(): ColorSchemeName {
  return override === 'auto' ? systemScheme() : override
}

function update(): void {
  const next = resolve()
  if (next === current) return
  current = next
  for (const listener of [...listeners]) {
    try {
      listener(next)
    } catch (error) {
      reportCallbackError(error)
    }
  }
}

export const Appearance = {
  getColorScheme(): ColorSchemeName {
    current ??= resolve()
    return current
  },

  addOnColorSchemeChangedListener(listener: (colorScheme: ColorSchemeName) => void): ListenerSubscription {
    current ??= resolve()
    listeners.add(listener)
    return { remove: () => { listeners.delete(listener) } }
  },

  setColorScheme(colorScheme: ColorSchemeOverride): void {
    override = colorScheme
    if (typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = colorScheme === 'auto' ? '' : colorScheme
    }
    update()
  },
}

function subscribe(onChange: () => void): () => void {
  const subscription = Appearance.addOnColorSchemeChangedListener(onChange)
  return subscription.remove
}

/** Returns the color scheme the app uses and subscribes to changes. */
export function useColorScheme(): ColorSchemeName {
  return useSyncExternalStore(subscribe, Appearance.getColorScheme, () => 'light')
}
