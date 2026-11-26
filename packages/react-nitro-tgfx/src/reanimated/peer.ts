import type { MaybeSharedValue } from '../compiler/values'

interface Frame {
  timeSinceFirstFrame: number
}

/** The Reanimated bindings this package uses. Each is absent when it is not installed. */
export interface Reanimated {
  makeMutable?: <T>(value: T) => MaybeSharedValue<T>
  runOnJS?: <A extends unknown[]>(
    fn: (...args: A) => void
  ) => (...args: A) => void
  startMapper?: (worklet: () => void, deps: unknown[]) => number
  stopMapper?: (id: number) => void
  useSharedValue?: <T>(initial: T) => MaybeSharedValue<T>
  useFrameCallback?: (cb: (frame: Frame) => void) => unknown
}

export interface Synchronizable<T> {
  getBlocking(): T
  setBlocking(value: T): void
}

export interface Worklets {
  scheduleOnRN?: <A extends unknown[]>(
    fn: (...a: A) => void,
    ...args: A
  ) => void
  scheduleOnUI?: (worklet: () => void) => void
  createSynchronizable?: <T>(initial: T) => Synchronizable<T>
}

/**
 * Reanimated, which React Nitro cannot load: every binding reads as absent, so
 * callers take the same paths they take without the install.
 */
export function reanimated(): Reanimated {
  'worklet'
  // TODO: resolve react-native-reanimated here, as upstream does, once React Nitro has a worklet runtime.
  return {}
}

/** True when react-native-reanimated resolves at all, whatever it exports. */
export function reanimatedInstalled(): boolean {
  return false
}

/**
 * Throw naming the bindings `feature` needs, rather than at module scope: these
 * are not public Reanimated API, so a rename must take down the one feature that
 * uses them and not every import of this package.
 */
export function requireReanimated(
  feature: string,
  names: (keyof Reanimated)[]
): Reanimated {
  const mod = reanimated()
  if (!reanimatedInstalled()) {
    throw new Error(
      `[tgfx] ${feature} needs react-native-reanimated, which React Nitro does not support yet.`
    )
  }
  const gone = names.filter((name) => mod[name] == null)
  if (gone.length > 0) {
    throw new Error(
      `[tgfx] react-native-reanimated is installed but does not export ${gone.join(
        '/'
      )}, which ${feature} needs.`
    )
  }
  return mod
}

/**
 * react-native-worklets, a hard peer of Reanimated. Call only behind
 * `requireReanimated`, which React Nitro never gets past.
 */
export function worklets(): Worklets {
  return {}
}
