import { createFileMetadataString, } from '../helpers.js'
import type { FileWithReferencedTypes } from '../SourceFile.js'
import type { RecordType } from '../types/RecordType.js'

export function createSwiftRecordBridge(
  record: RecordType
): FileWithReferencedTypes {
  const imports = record.getRequiredImports('swift').map((i) => `import ${i.name}`)

  const keyType = record.keyType.getCode('swift')
  const valueType = record.valueType.getCode('swift')

  const code = `
${createFileMetadataString(`${record.specializationName}.swift`)}

${imports.join('\n')}

public struct ${record.specializationName} {
  private var dictionary: Dictionary<${keyType}, ${valueType}>

  public mutating func set(key: ${keyType}, value: ${valueType}) {
    dictionary[${keyType}] = ${valueType}
  }

  public func get(key: ${keyType}) -> ${valueType}? {
    return dictionary[${keyType}]
  }

  public func keys() -> [${keyType}] {
    return dictionary.keys
  }
}
  `.trim()

  return {
    content: code,
    language: 'swift',
    name: `${record.specializationName}.swift`,
    platform: 'ios',
    subdirectory: [],
    referencedTypes: [record.keyType, record.valueType],
  }
}
