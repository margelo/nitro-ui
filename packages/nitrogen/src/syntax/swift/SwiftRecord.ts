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
  private var _dictionary: [${keyType}: ${valueType}]
  public var dictionary: [${keyType}: ${valueType}] { _dictionary }

  public init(_ dictionary: [${keyType}: ${valueType}]) {
    self.dictionary = dictionary
  }
  public init(minimumCapacity: Int) {
    self.dictionary = .init(minimumCapacity: minimumCapacity)
  }

  public mutating func set(key: ${keyType}, value: ${valueType}) {
    dictionary[key] = value
  }

  public func get(key: ${keyType}) -> ${valueType}? {
    return dictionary[key]
  }

  public func keys() -> [${keyType}] {
    return Array(dictionary.keys)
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
