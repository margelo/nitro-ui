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
  switch (spec.language) {
    case 'swift':
      // The Swift bridge defines the spec's Class::get().
      break
    case 'c++':
      break
    case 'kotlin':
      throw new Error('Kotlin class registration is not implemented yet.')
  }
  const { HybridTSpec } = getHybridObjectName(spec.name)
  const header = new HybridObjectType(spec).getCppHeader()
  const registration = `
HybridClassRegistry::registerHybridClass(${HybridTSpec}::Class::get());
`.trim()
  return {
    imports: [{ language: 'c++', declaration: header }],
    registration: registration,
  }
}
