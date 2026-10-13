import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { SourceFile } from '../SourceFile.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { getImportsCode } from '../getImportCode.js'
import { createFileMetadataString } from '../helpers.js'
import { getSwiftImplementationImports } from './getSwiftImports.js'

export function getSwiftHybridImplementationName(
  spec: HybridObjectSpec<'swift'>
): string {
  return `${getHybridObjectName(spec.name).HybridTSpec}Implementation`
}

/**
 * Resolve the concrete type in a file without C++ imports. An imported Clang
 * namespace can shadow a Swift module with the same name in the `_cxx` file.
 */
export function createSwiftHybridImplementation(
  spec: HybridObjectSpec<'swift'>
): SourceFile[] {
  const implementation = spec.implementation
  if (implementation == null) return []

  const aliasName = getSwiftHybridImplementationName(spec)
  const fileName = `${aliasName}.swift`
  const implementationName = `${implementation.module}.${implementation.className}`
  const imports = getImportsCode(getSwiftImplementationImports(spec))
  const swiftCode = `
${createFileMetadataString(fileName)}

${imports}

internal typealias ${aliasName} = ${implementationName}
`.trim()
  return [
    {
      name: fileName,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
      content: swiftCode,
    },
  ]
}
