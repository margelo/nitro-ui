import type { GetCodeOptions } from '../../types/Type.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile } from '../../SourceFile.js'
import { RecordType } from '../../types/RecordType.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceImport } from '../../SourceFile.js'
import { indent } from '../../../utils.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftRecordType extends RecordType implements SwiftType {
  override readonly keyType: SwiftType
  override readonly valueType: SwiftType

  constructor(readonly type: RecordType) {
    const keyType = wrapSwiftType(type.keyType)
    const valueType = wrapSwiftType(type.valueType)
    super(keyType, valueType)
    this.keyType = keyType
    this.valueType = valueType
  }

  /** The `swift_bridge` alias of the `std::unordered_map`. */
  override get specializationName(): string {
    return escapeCppName(this.getCode('c++', { context: 'value' }))
  }

  toSwift(cppValue: string): string {
    const swiftDictionaryType = this.type.getCode('swift', { context: 'value' })
    const cppMapType = this.getCode('swift', { context: 'value' })
    const cppToSwiftKeyCode = this.keyType.toSwift('__entry.first')
    const cppToSwiftValueCode = this.valueType.toSwift('__entry.second')
    // Swift can only iterate C++ maps with for-in from iOS/macOS 27 on.
    // updateValue keeps nil values that a subscript assignment would remove.
    return `
{ (__map: ${cppMapType}) -> ${swiftDictionaryType} in
  var __dictionary = ${swiftDictionaryType}(minimumCapacity: __map.size())
  __map.forEach({ __entry in
    __dictionary.updateValue(${indent(cppToSwiftValueCode, '    ')}, forKey: ${indent(cppToSwiftKeyCode, '    ')})
  })
  return __dictionary
}(${cppValue})
`.trim()
  }
  fromSwift(swiftValue: string): string {
    const alias = this.specializationName
    const swiftDictionaryType = this.type.getCode('swift', { context: 'value' })
    const cppMapType = this.getCode('swift', { context: 'value' })
    const swiftToCppKeyCode = this.keyType.fromSwift('__key')
    const swiftToCppValueCode = this.valueType.fromSwift('__value')
    return `
{ (__dictionary: ${swiftDictionaryType}) -> ${cppMapType} in
  var __map = bridge.create_${alias}(__dictionary.count)
  for (__key, __value) in __dictionary {
    bridge.emplace_${alias}(&__map, ${indent(swiftToCppKeyCode, '    ')}, ${indent(swiftToCppValueCode, '    ')})
  }
  return __map
}(${swiftValue})
`.trim()
  }
  get exposedType(): SwiftType {
    return this
  }
  readonly isCppTriviallyCopyable = false

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return [...this.keyType.getExtraFiles(), ...this.valueType.getExtraFiles()]
  }

  get requiredCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const mapType = this.getCode('c++', { context: 'value' })
    const keyType = this.keyType.getCode('c++', { context: 'value' })
    const valueType = this.valueType.getCode('c++', { context: 'value' })
    // Swift inserts through emplace_ instead of the map's subscript. The subscript
    // needs the CxxPair conformance of the map's std::pair, whose synthesized
    // `first` setter every Swift file using it emits again, so linking the module
    // fails with duplicate symbols.
    const mapHelpersCode = `
using ${alias} = ${mapType};
inline ${alias} create_${alias}(size_t size) noexcept {
  ${alias} map;
  map.reserve(size);
  return map;
}
inline void emplace_${alias}(${alias}& map, ${keyType} key, ${valueType} value) noexcept {
  map.emplace(std::move(key), std::move(value));
}
`.trim()
    return [
      ...this.keyType.requiredCppHelpers,
      ...this.valueType.requiredCppHelpers,
      {
        header: {
          code: mapHelpersCode,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      },
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push(
          ...this.keyType.getRequiredImports(language, context),
          ...this.valueType.getRequiredImports(language, context),
          {
            language: language,
            declaration: { name: 'unordered_map', space: 'system' },
          }
        )
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
