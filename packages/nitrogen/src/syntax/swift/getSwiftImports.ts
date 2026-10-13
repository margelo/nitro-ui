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
    .map((i) => ({ ...i, access }))
}

/** Concrete implementations are referenced only from generated Swift bodies. */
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
