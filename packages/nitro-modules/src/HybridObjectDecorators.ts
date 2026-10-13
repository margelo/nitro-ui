import type { HybridObjectPlatformOptions } from './HybridObjectPlatformOptions'

// A full ClassDecoratorContext requires a public constructor. Specs can also
// have protected or private constructors, so only constrain the decorator kind.
type HybridObjectDecorator = (
  target: unknown,
  context?: Pick<ClassDecoratorContext, 'kind'>
) => void

/**
 * Selects the iOS implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the original `.nitro.d.ts` file.
 * Declaration files are never executed; Nitrogen reads the decorator as metadata.
 */
export function iOS(
  _options: HybridObjectPlatformOptions<'c++' | 'swift'>
): HybridObjectDecorator {
  return () => {}
}

/**
 * Selects the Android implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the original `.nitro.d.ts` file.
 * Declaration files are never executed; Nitrogen reads the decorator as metadata.
 */
export function Android(
  _options: HybridObjectPlatformOptions<'c++' | 'kotlin'>
): HybridObjectDecorator {
  return () => {}
}
