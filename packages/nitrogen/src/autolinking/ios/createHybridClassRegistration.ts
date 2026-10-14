import type { HybridObjectSpec } from '../../syntax/HybridObjectSpec.js'
import type { SourceImport } from '../../syntax/SourceFile.js'
import { getHybridObjectName } from '../../syntax/getHybridObjectName.js'
import { HybridObjectType } from '../../syntax/types/HybridObjectType.js'

interface HybridClassRegistration {
  imports: SourceImport[]
  registration: string
}

export function createHybridClassRegistration(
  spec: HybridObjectSpec
): HybridClassRegistration {
  const names = getHybridObjectName(spec.name)
  let className: string
  let header: SourceImport<'c++'>['declaration']
  switch (spec.language) {
    case 'swift':
      className = names.HybridTSpecSwift
      // This module's Swift bridge is generated beside its autolinking file.
      header = { name: `${className}.hpp`, space: 'user' }
      break
    case 'c++':
      className = names.HybridTSpec
      header = new HybridObjectType(spec).getCppHeader()
      break
    case 'kotlin':
      throw new Error('Kotlin class registration is not implemented yet.')
  }
  const registration = `
HybridClassRegistry::registerHybridClass(${className}::getStaticHybridClass());
`.trim()
  return {
    imports: [{ language: 'c++', declaration: header }],
    registration: registration,
  }
}
