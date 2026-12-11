import type { EdgeInsets } from 'nitro-ui-renderer'

/** Brand symbol identifying a declarative safe-area inset token. */
export const SAFE_AREA_TOKEN = Symbol('nitro.safeArea')

/** Safe-area edge name. */
export type SafeAreaEdge = keyof EdgeInsets

/**
 * Declarative safe-area inset length that compiles to native `useSafeAreaInsets()`
 * values on iOS/Android and `env(safe-area-inset-*)` on Web.
 */
export interface SafeAreaValue {
  readonly [SAFE_AREA_TOKEN]: true
  readonly edge: SafeAreaEdge
  readonly offset: number
  /** Returns a new safe-area length with {@linkcode offset} points added. */
  add(offset: number): SafeAreaValue
}

function createSafeAreaValue(edge: SafeAreaEdge, offset: number): SafeAreaValue {
  if (__DEV__ && !Number.isFinite(offset)) {
    throw new Error(`safeArea.${edge}.add() requires a finite number offset.`)
  }
  const value: SafeAreaValue = {
    [SAFE_AREA_TOKEN]: true,
    edge: edge,
    offset: offset,
    add(extra: number): SafeAreaValue {
      return createSafeAreaValue(edge, offset + extra)
    },
  }
  return Object.freeze(value)
}

/** Returns whether {@linkcode value} is a declarative {@linkcode SafeAreaValue}. */
export function isSafeAreaValue(value: unknown): value is SafeAreaValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    SAFE_AREA_TOKEN in value &&
    Reflect.get(value, SAFE_AREA_TOKEN) === true
  )
}

/** Resolves a {@linkcode SafeAreaValue} against concrete native {@linkcode EdgeInsets}. */
export function resolveSafeAreaValue(value: SafeAreaValue, insets: EdgeInsets): number {
  return insets[value.edge] + value.offset
}

/**
 * Declarative safe-area inset tokens for use inside `defineStyles(...)`.
 * @example
 * paddingTop: safeArea.top.add(t.space.md),
 * paddingBottom: safeArea.bottom,
 */
export const safeArea: Readonly<Record<SafeAreaEdge, SafeAreaValue>> = Object.freeze({
  top: createSafeAreaValue('top', 0),
  right: createSafeAreaValue('right', 0),
  bottom: createSafeAreaValue('bottom', 0),
  left: createSafeAreaValue('left', 0),
})
