import type { SourceImport } from '../SourceFile.js'
import type { Type } from '../types/Type.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { getModuleDependencies } from '../getModuleDependencies.js'

/** Bridge namespaces include declarations owned by dependent AppleCxx modules. */
export function getSwiftBridgeImports(
  spec: HybridObjectSpec
): SourceImport<'swift'>[] {
  const dependencies = getModuleDependencies([spec], spec.config)
  return [spec.config, ...dependencies].map((config) => ({
    language: 'swift',
    name: `${config.getIosModuleName()}AppleCxx`,
    access: 'public',
  }))
}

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
