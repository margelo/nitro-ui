import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { Appearance, type Breakpoints, type ColorSchemeName, type ListenerSubscription } from 'nitro-ui-renderer'

/** Recursive static token value allowed inside `defineThemes(...)`. Functions are disallowed for Web CSS parity. */
export type ThemeTokenValue =
  | string
  | number
  | boolean
  | readonly ThemeTokenValue[]
  | { readonly [key: string]: ThemeTokenValue }

/** A single named theme's static token tree. */
export type ThemeTokens = {
  readonly [key: string]: ThemeTokenValue
}

/** Map of named themes passed to {@linkcode defineThemes}. */
export type ThemeCollection = Readonly<Record<string, ThemeTokens>>

type WidenThemeAtom<T> =
  T extends string
    ? string
    : T extends number
      ? number
      : T extends boolean
        ? boolean
        : T extends readonly (infer Item)[]
          ? readonly WidenThemeValue<Item>[]
          : T

/** Widens literal theme values and collapses multi-theme unions into a single object type. */
export type WidenThemeValue<T> =
  [T] extends [readonly unknown[]]
    ? T extends readonly (infer Item)[]
      ? readonly WidenThemeValue<Item>[]
      : never
    : [T] extends [Readonly<Record<string, unknown>>]
      ? { readonly [K in keyof T]: WidenThemeValue<T[K]> }
      : WidenThemeAtom<T>

/** Single non-union theme token type returned by `useTheme()` and `getTheme()`. */
export type ResolvedTheme<Themes extends ThemeCollection> = {
  readonly [K in keyof Themes[Extract<keyof Themes, string>]]: WidenThemeValue<
    Themes[Extract<keyof Themes, string>][K]
  >
}

/** Configuration accepted by {@linkcode defineThemes}. */
export interface DefineThemesConfig<
  Themes extends ThemeCollection,
  Bp extends Breakpoints | undefined = undefined,
> {
  readonly themes: Themes
  /** Mobile-first `min-width` breakpoint map in points (must include a `0`-width base entry). */
  readonly breakpoints?: Bp
  /**
   * Follow the native `Appearance` color scheme (`'light'` / `'dark'`) when matching themes exist.
   * Defaults to `true`.
   */
  readonly adaptive?: boolean
  /** Fallback theme name when adaptive mode is off or no matching scheme exists. */
  readonly initialTheme?: Extract<keyof Themes, string>
}

export type ThemeSelection<Themes extends ThemeCollection> =
  | Extract<keyof Themes, string>
  | 'system'

export interface ThemeProviderProps<Themes extends ThemeCollection> {
  /** Overrides the active theme for this subtree, or `'system'` to follow the global/system theme. */
  readonly theme: ThemeSelection<Themes>
  readonly children: ReactNode
}

export interface DefinedThemes<
  Themes extends ThemeCollection,
  Bp extends Breakpoints | undefined,
> {
  readonly ThemeProvider: (props: ThemeProviderProps<Themes>) => ReactNode
  readonly useTheme: () => ResolvedTheme<Themes>
  readonly setTheme: (theme: ThemeSelection<Themes>) => void
  readonly getTheme: () => ResolvedTheme<Themes>
  readonly getThemeName: () => Extract<keyof Themes, string>
  readonly themes: Themes
  readonly breakpoints: Bp
}

export interface RegisteredThemeStore {
  readonly id: number
  readonly getThemeNames: () => readonly string[]
  readonly getActiveThemeName: (override?: string) => string
  readonly getThemeByName: (name: string) => ThemeTokens
  readonly subscribe: (onChange: () => void) => () => void
  readonly breakpoints: Breakpoints | undefined
  readonly orderedBreakpoints: readonly string[]
}

const ThemeOverrideContext = createContext<string | undefined>(undefined)

let activeThemeStore: RegisteredThemeStore | undefined
let nextThemeStoreId = 1

export function getRegisteredThemeStore(): RegisteredThemeStore | undefined {
  return activeThemeStore
}

/** Reads the nearest `<ThemeProvider>` override (if any). */
export function useThemeOverride(): string | undefined {
  return useContext(ThemeOverrideContext)
}

function assertStaticTokens(value: unknown, path: string): void {
  if (typeof value === 'function') {
    throw new Error(`Theme token "${path}" cannot be a function. Theme tokens must be static values.`)
  }
  if (Array.isArray(value)) {
    for (const [index, entry] of value.entries()) {
      assertStaticTokens(entry, `${path}[${index}]`)
    }
    return
  }
  if (typeof value === 'object' && value !== null) {
    for (const key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      let nextPath: string
      if (path === '') {
        nextPath = key
      } else {
        nextPath = `${path}.${key}`
      }
      assertStaticTokens(Reflect.get(value, key), nextPath)
    }
  }
}

function getOrderedBreakpoints(breakpoints: Breakpoints | undefined): readonly string[] {
  if (breakpoints === undefined) return []
  const entries: { readonly name: string; readonly minWidth: number }[] = []
  for (const name in breakpoints) {
    if (!Object.prototype.hasOwnProperty.call(breakpoints, name)) continue
    const minWidth = breakpoints[name]
    if (minWidth === undefined) continue
    entries.push({ name: name, minWidth: minWidth })
  }
  entries.sort((left, right) => left.minWidth - right.minWidth)
  return entries.map((entry) => entry.name)
}

function readSystemColorScheme(): ColorSchemeName | undefined {
  try {
    return Appearance.getColorScheme()
  } catch {
    // On iOS, Appearance.getColorScheme() throws before the first window is created.
    return undefined
  }
}

function toResolvedTheme<Themes extends ThemeCollection>(
  theme: Themes[Extract<keyof Themes, string>],
): ResolvedTheme<Themes>
function toResolvedTheme(theme: ThemeTokens): unknown {
  return theme
}

/**
 * Defines your app's static theme tokens and optional breakpoints, returning a global store
 * (`setTheme`, `useTheme`) and a subtree override component (`ThemeProvider`).
 *
 * Also registers the themes and breakpoints for `defineStyles((t) => ...)` and `useStyles(...)`.
 */
export function defineThemes<
  Themes extends ThemeCollection,
  const Bp extends Breakpoints,
>(
  config: DefineThemesConfig<Themes, Bp> & { readonly breakpoints: Bp },
): DefinedThemes<Themes, Bp>
export function defineThemes<
  Themes extends ThemeCollection,
>(
  config: DefineThemesConfig<Themes, undefined>,
): DefinedThemes<Themes, undefined>
export function defineThemes<
  Themes extends ThemeCollection,
  const Bp extends Breakpoints | undefined = undefined,
>(config: DefineThemesConfig<Themes, Bp>): DefinedThemes<Themes, Bp | undefined> {
  const { themes, breakpoints, adaptive = true, initialTheme } = config
  const themeNames: Extract<keyof Themes, string>[] = []
  for (const name in themes) {
    if (!Object.prototype.hasOwnProperty.call(themes, name)) continue
    if (__DEV__) {
      assertStaticTokens(themes[name], name)
    }
    themeNames.push(name)
  }
  const firstThemeName = themeNames[0]
  if (firstThemeName === undefined) {
    throw new Error('defineThemes() requires at least one theme.')
  }

  let fallbackThemeName: Extract<keyof Themes, string>
  if (initialTheme !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(themes, initialTheme)) {
      throw new Error(`Unknown initialTheme "${initialTheme}" in defineThemes().`)
    }
    fallbackThemeName = initialTheme
  } else if (Object.prototype.hasOwnProperty.call(themes, 'light')) {
    const lightName = themeNames.find((name) => name === 'light')
    fallbackThemeName = lightName ?? firstThemeName
  } else {
    fallbackThemeName = firstThemeName
  }

  let selectedMode: Extract<keyof Themes, string> | 'system'
  if (adaptive) {
    selectedMode = 'system'
  } else {
    selectedMode = fallbackThemeName
  }
  const subscribers = new Set<() => void>()
  let appearanceSubscription: ListenerSubscription | undefined
  let cachedSystemScheme: ColorSchemeName | undefined
  let hasTaskSchemeRead = false

  const clearTaskSchemeRead = () => {
    hasTaskSchemeRead = false
  }

  const resolveThemeName = (override?: string): Extract<keyof Themes, string> => {
    if (override !== undefined && override !== 'system') {
      const matchedOverride = themeNames.find((name) => name === override)
      if (matchedOverride !== undefined) return matchedOverride
      if (__DEV__) {
        throw new Error(`Unknown theme "${override}" passed to ThemeProvider.`)
      }
    }

    if (selectedMode !== 'system') {
      return selectedMode
    }

    if (adaptive) {
      if (!hasTaskSchemeRead) {
        cachedSystemScheme = readSystemColorScheme()
        hasTaskSchemeRead = true
        queueMicrotask(clearTaskSchemeRead)
      }
      if (cachedSystemScheme !== undefined) {
        const matchedSystem = themeNames.find((name) => name === cachedSystemScheme)
        if (matchedSystem !== undefined) return matchedSystem
      }
    }

    return fallbackThemeName
  }

  const notifySubscribers = () => {
    hasTaskSchemeRead = false
    for (const subscriber of [...subscribers]) {
      subscriber()
    }
  }

  const subscribe = (onChange: () => void): (() => void) => {
    if (adaptive && appearanceSubscription === undefined) {
      hasTaskSchemeRead = false
      try {
        appearanceSubscription = Appearance.addOnColorSchemeChangedListener(() => {
          notifySubscribers()
        })
      } catch {
        // Ignore when running outside native modules (e.g. unit tests).
      }
    }
    subscribers.add(onChange)
    return () => {
      subscribers.delete(onChange)
      if (subscribers.size > 0) return
      appearanceSubscription?.remove()
      appearanceSubscription = undefined
      hasTaskSchemeRead = false
    }
  }

  const getThemeByName = (name: string): Themes[Extract<keyof Themes, string>] => {
    const matched = themeNames.find((candidate) => candidate === name)
    const key = matched ?? fallbackThemeName
    return themes[key]
  }

  const setTheme = (next: ThemeSelection<Themes>): void => {
    if (next !== 'system' && !Object.prototype.hasOwnProperty.call(themes, next)) {
      throw new Error(`Unknown theme "${next}" passed to setTheme().`)
    }
    if (selectedMode === next) return
    selectedMode = next
    notifySubscribers()
  }

  const getThemeName = (): Extract<keyof Themes, string> => resolveThemeName()

  const getTheme = (): ResolvedTheme<Themes> => toResolvedTheme<Themes>(themes[resolveThemeName()])

  const useTheme = (): ResolvedTheme<Themes> => {
    const override = useContext(ThemeOverrideContext)
    const activeName = useSyncExternalStore(subscribe, () => resolveThemeName(override))
    return toResolvedTheme<Themes>(themes[activeName])
  }

  function ThemeProvider(props: ThemeProviderProps<Themes>): ReactNode {
    return (
      <ThemeOverrideContext value={props.theme}>
        {props.children}
      </ThemeOverrideContext>
    )
  }

  const orderedBreakpoints = getOrderedBreakpoints(breakpoints)
  const store: RegisteredThemeStore = {
    id: nextThemeStoreId++,
    getThemeNames: () => themeNames,
    getActiveThemeName: resolveThemeName,
    getThemeByName: getThemeByName,
    subscribe: subscribe,
    breakpoints: breakpoints,
    orderedBreakpoints: orderedBreakpoints,
  }
  activeThemeStore = store

  return {
    ThemeProvider: ThemeProvider,
    useTheme: useTheme,
    setTheme: setTheme,
    getTheme: getTheme,
    getThemeName: getThemeName,
    themes: themes,
    breakpoints: breakpoints,
  }
}
