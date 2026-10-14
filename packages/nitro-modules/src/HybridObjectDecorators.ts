import type { HybridObjectPlatformOptions } from './HybridObjectPlatformOptions'

// A full ClassDecoratorContext requires a public constructor. Specs can also
// have protected or private constructors, so only constrain the decorator kind.
type HybridObjectDecorator = (
  target: unknown,
  context?: Pick<ClassDecoratorContext, 'kind'>
) => void

/**
 * Selects the iOS implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the `.nitro.ts` spec.
 * The decorated class is declared with `declare`, so it emits no JavaScript and this never runs.
 */
export function iOS(
  _options: HybridObjectPlatformOptions<'c++' | 'swift'>
): HybridObjectDecorator {
  return () => {}
}

/**
 * Selects the Android implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the `.nitro.ts` spec.
 * The decorated class is declared with `declare`, so it emits no JavaScript and this never runs.
 */
export function Android(
  _options: HybridObjectPlatformOptions<'c++' | 'kotlin'>
): HybridObjectDecorator {
  return () => {}
}
