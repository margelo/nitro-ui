import { createSwiftConverter } from './SwiftConverter.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftRecordType } from './types/SwiftRecordType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'

export function createSwiftRecordBridge(type: SwiftRecordType): SourceFile[] {
  const swiftStructName = type.name
  const swiftKeyType = type.keyType
  const swiftValueType = type.valueType
  const swiftDictionaryType = type.type.getCode('swift', { context: 'property' })
  const swiftImports = getImportsCode([
    ...getSwiftImports([type.type, swiftKeyType, swiftValueType], 'public'),
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
  ])
  // Optional values that need a conversion use `.map`. The subscript setter
  // takes `Value?` and the cursor slot is optional too, so Swift would infer
  // a double optional for that `.map` and turn `nil` into the outer `.none`:
  // the subscript removes the key and the slot is set to `.none` while next()
  // returns true. `updateValue` and `.some(...)` take the wrapped type, so
  // `nil` stays a value.
  const setBody = `storage.updateValue(${swiftValueType.toSwift('value')}, forKey: ${swiftKeyType.toSwift('key')})`
  const enumerateBody = `
guard let entry = iterator.next() else {
  return false
}
key = ${swiftKeyType.fromSwift('entry.key')}
value = .some(${swiftValueType.fromSwift('entry.value')})
return true
`.trim()
  const swiftFile: SourceFile = {
    name: `${swiftStructName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${swiftStructName}.swift`)}

${swiftImports}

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

  public mutating func set(key: ${swiftKeyType.getCode('swift', { context: 'property' })}, value: ${swiftValueType.getCode('swift', { context: 'property' })}) {
    ${indent(setBody, '    ')}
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
    public mutating func next(key: inout ${swiftKeyType.getCode('swift', { context: 'property' })}?, value: inout ${swiftValueType.getCode('swift', { context: 'property' })}?) -> Bool {
      ${indent(enumerateBody, '      ')}
    }
  }
}
`.trim(),
  }
  const jsiDictionaryConverter = `SwiftDictionaryJSIConverter<${type.getCode('c++', { context: 'type-argument' })}, ${swiftKeyType.getCode('c++', { context: 'type-argument' })}, ${swiftValueType.getCode('c++', { context: 'type-argument' })}>`
  const cppDictionaryType = type.type.getCode('c++', {
    context: 'type-argument',
    fullyQualified: true,
  })
  const nativeDictionaryConverter = `SwiftDictionaryConverter<${cppDictionaryType}, SwiftType, ${swiftKeyType.getCode('c++', { context: 'type-argument' })}, ${swiftValueType.getCode('c++', { context: 'type-argument' })}>`
  const swiftToCppConverterCode = `return ${nativeDictionaryConverter}::fromSwift(value);`
  const cppToSwiftConverterCode = `return ${nativeDictionaryConverter}::toSwift(value);`
  const jsToSwiftConverterCode = `return ${jsiDictionaryConverter}::fromJSI(runtime, value);`
  const swiftToJSConverterCode = `return ${jsiDictionaryConverter}::toJSI(runtime, value);`
  const jsCanConvertCode = `return ${jsiDictionaryConverter}::canConvert(runtime, value);`
  return [
    swiftFile,
    ...createSwiftConverter({
      name: type.name,
      cppType: type.type,
      swiftType: type,
      fromSwift: swiftToCppConverterCode,
      toSwift: cppToSwiftConverterCode,
      imports: [
        {
          language: 'c++',
          declaration: {
            name: 'NitroModulesSwiftBridge/SwiftConverter+Dictionary.hpp',
            space: 'system',
          },
        },
      ],
    }),
    ...createSwiftJSIConverter({
      name: swiftStructName,
      cppType: type.getCode('c++', { context: 'value' }),
      forwardDeclaration: type.forwardDeclaration,
      imports: [
        {
          language: 'c++',
          declaration: {
            name: 'NitroModulesSwiftBridge/JSIConverter+SwiftDictionary.hpp',
            space: 'system',
          },
        },
      ],
      fromJSI: jsToSwiftConverterCode,
      toJSI: swiftToJSConverterCode,
      canConvert: jsCanConvertCode,
    }),
  ]
}
