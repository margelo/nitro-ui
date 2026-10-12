import { createSwiftConverter } from './SwiftConverter.js'
import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftRecordType } from './types/SwiftRecordType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftRecordBridge(type: SwiftRecordType): SourceFile[] {
  const swiftStructName = type.name
  const swiftKeyType = type.keyType
  const swiftValueType = type.valueType
  const swiftDictionaryType = type.type.getCode('swift')
  const swiftImports = type.type
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  swiftImports.push(
    'import NitroModulesAppleSwift',
    'import CxxStdlib',
    `import ${NitroConfig.current.getIosModuleName()}AppleCxx`
  )
  const enumerateBody = `
guard let entry = iterator.next() else {
  return false
}
key = ${swiftKeyType.fromSwift('entry.key')}
value = ${swiftValueType.fromSwift('entry.value')}
return true
`.trim()
  const swiftFile: SourceFile = {
    name: `${swiftStructName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${swiftStructName}.swift`)}

${swiftImports.filter(isNotDuplicate).join('\n')}

@_expose(Cxx)
public struct ${swiftStructName} {
  private var storage: ${swiftDictionaryType}
  public var dictionary: ${swiftDictionaryType} { storage }

  public init(_ dictionary: ${swiftDictionaryType}) {
    self.storage = dictionary
  }
  public init(minimumCapacity: Int) {
    self.storage = .init(minimumCapacity: minimumCapacity)
  }

  public mutating func set(key: ${swiftKeyType.getCode('swift')}, value: ${swiftValueType.getCode('swift')}) {
    storage[${swiftKeyType.toSwift('key')}] = ${swiftValueType.toSwift('value')}
  }

  public borrowing func makeCursor() -> Cursor {
    return Cursor(storage)
  }

  public struct Cursor {
    private var iterator: ${swiftDictionaryType}.Iterator

    fileprivate init(_ dictionary: ${swiftDictionaryType}) {
      self.iterator = dictionary.makeIterator()
    }

    // Optional output slots also support values without a default initializer.
    public mutating func next(key: inout ${swiftKeyType.getCode('swift')}?, value: inout ${swiftValueType.getCode('swift')}?) -> Bool {
      ${indent(enumerateBody, '      ')}
    }
  }
}
`.trim(),
  }
  const cppDictionaryConverter = `SwiftDictionaryJSIConverter<${type.getCode('c++')}, ${swiftKeyType.getCode('c++')}, ${swiftValueType.getCode('c++')}>`
  return [
    swiftFile,
    ...createSwiftConverter(
      type.name,
      type.type,
      type,
      `return SwiftDictionaryConverter<${type.type.getCode('c++', { fullyQualified: true })}, SwiftType, ${swiftKeyType.getCode('c++')}, ${swiftValueType.getCode('c++')}>::fromSwift(value);`,
      `return SwiftDictionaryConverter<${type.type.getCode('c++', { fullyQualified: true })}, SwiftType, ${swiftKeyType.getCode('c++')}, ${swiftValueType.getCode('c++')}>::toSwift(value);`,
      [
        {
          name: 'NitroModulesSwiftBridge/SwiftConverter+Dictionary.hpp',
          language: 'c++',
          space: 'system',
        },
      ]
    ),
    ...createSwiftJSIConverter({
      name: swiftStructName,
      cppType: type.getCode('c++'),
      forwardDeclaration: type.forwardDeclaration,
      imports: [
        {
          name: 'NitroModulesSwiftBridge/JSIConverter+SwiftDictionary.hpp',
          language: 'c++',
          space: 'system',
        },
      ],
      fromJSI: `return ${cppDictionaryConverter}::fromJSI(runtime, value);`,
      toJSI: `return ${cppDictionaryConverter}::toJSI(runtime, value);`,
      canConvert: `return ${cppDictionaryConverter}::canConvert(runtime, value);`,
    }),
  ]
}
