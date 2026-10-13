import type { HybridObjectSpec } from '../../syntax/HybridObjectSpec.js'
import type { SourceImport } from '../../syntax/SourceFile.js'
import { getHybridObjectName } from '../../syntax/getHybridObjectName.js'
import { HybridObjectType } from '../../syntax/types/HybridObjectType.js'

interface HybridPrototypeRegistration {
  imports: SourceImport[]
  registration: string
}

export function createHybridPrototypeRegistration(
  spec: HybridObjectSpec
): HybridPrototypeRegistration {
  const names = getHybridObjectName(spec.name)
  let provider: string
  let header: SourceImport<'c++'>['declaration']
  switch (spec.language) {
    case 'swift':
      provider = names.HybridTSpecSwift
      header = { name: `${provider}.hpp`, space: 'user' }
      break
    case 'c++':
      provider = names.HybridTSpec
      header = new HybridObjectType(spec).getCppHeader()
      break
    case 'kotlin':
      throw new Error('Kotlin prototype registration is not implemented yet.')
  }
  const registration = `
HybridPrototypeRegistry::registerHybridPrototype(${provider}::HybridPrototype::get());
`.trim()
  return {
    imports: [{ language: 'c++', declaration: header }],
    registration: registration,
  }
}
