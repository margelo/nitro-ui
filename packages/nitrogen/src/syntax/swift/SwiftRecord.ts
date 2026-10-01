import { createFileMetadataString } from '../helpers.js'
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
  private var storage: [${keyType}: ${valueType}]
  public var dictionary: [${keyType}: ${valueType}] { storage }
  public var count: Int { storage.count }

  public init(_ dictionary: [${keyType}: ${valueType}]) {
    self.storage = dictionary
  }
  public init(minimumCapacity: Int) {
    self.storage = .init(minimumCapacity: minimumCapacity)
  }

  public mutating func set(key: ${keyType}, value: ${valueType}) {
    storage[key] = value
  }

  public func get(key: ${keyType}) -> ${valueType}? {
    return storage[key]
  }

  public func makeCursor() -> Cursor {
    return Cursor(storage)
  }

  public struct Cursor {
    private var iterator: Dictionary<${keyType}, ${valueType}>.Iterator
    private var current: Dictionary<${keyType}, ${valueType}>.Element?

    fileprivate init(_ dictionary: [${keyType}: ${valueType}]) {
      self.iterator = dictionary.makeIterator()
    }

    public mutating func advance() -> Bool {
      current = iterator.next()
      return current != nil
    }

    // Access key and value only after advance() returns true.
    public var key: ${keyType} { current!.key }
    public var value: ${valueType} { current!.value }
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
