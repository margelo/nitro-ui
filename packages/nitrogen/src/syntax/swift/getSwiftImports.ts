import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { SourceImport } from '../SourceFile.js'
import type { Type } from '../types/Type.js'

/** Collect dependencies at the access level needed by their generated Swift usage. */
export function getSwiftImports(
  types: Pick<Type, 'getRequiredImports'>[],
  access: SourceImport<'swift'>['access']
): SourceImport<'swift'>[] {
  return types
    .flatMap((type) => type.getRequiredImports('swift'))
    .filter((i) => i.language === 'swift')
    .map((i) => ({ ...i, access: access }))
}

/**
 * Swift requires the defining module to be imported where an initializer or
 * static method is called, even when its type is available through an alias.
 * These calls only appear in generated bodies, so the import stays internal.
 */
export function getSwiftImplementationImports(
  spec: HybridObjectSpec<'swift'>
): SourceImport<'swift'>[] {
  const implementation = spec.implementation
  if (
    implementation == null ||
    implementation.module === spec.config.getIosModuleName()
  ) {
    return []
  }
  return [
    { language: 'swift', name: implementation.module, access: 'internal' },
  ]
}
