import type { CppHelper } from '../../c++/CppHelper.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { ArrayType } from '../../types/ArrayType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { indent } from '../../../utils.js'
import { getSwiftBridgeImports } from '../getSwiftImports.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftArrayType extends ArrayType implements SwiftType {
  override readonly itemType: SwiftType

  constructor(readonly type: ArrayType) {
    const itemType = wrapSwiftType(type.itemType)
    super(itemType)
    this.itemType = itemType
  }

  /** The `swift_bridge` alias of the `std::vector`. */
  get specializationName(): string {
    return escapeCppName(this.getCode('c++', { context: 'value' }))
  }

  toSwift(cppValue: string): string {
    if (this.itemType.isBulkCopyable === true) {
      const alias = this.specializationName
      const swiftArrayType = this.type.getCode('swift', { context: 'value' })
      const cppVectorType = this.getCode('swift', { context: 'value' })
      // The Swift buffer is only borrowed for the C++ call.
      return `
{ (__vector: ${cppVectorType}) -> ${swiftArrayType} in
  let __count = Int(__vector.size())
  return ${swiftArrayType}(unsafeUninitializedCapacity: __count, initializingWith: { __buffer, __initialized in
    if __count > 0 {
      bridge.copy_${alias}_to(__vector, __buffer.baseAddress!)
    }
    __initialized = __count
  })
}(${cppValue})
`.trim()
    }
    const cppToSwiftItemCode =
      this.itemType.vectorItemToSwift?.('__item') ??
      this.itemType.toSwift('__item')
    return `
${cppValue}.map({ __item in
  ${indent(cppToSwiftItemCode, '  ')}
})
`.trim()
  }
  fromSwift(swiftValue: string): string {
    const alias = this.specializationName
    if (this.itemType.isBulkCopyable === true) {
      // The Swift buffer is only borrowed for the C++ call.
      return `
${swiftValue}.withUnsafeBufferPointer({ __buffer in
  bridge.copy_${alias}(__buffer.baseAddress, __buffer.count)
})
`.trim()
    }
    const swiftArrayType = this.type.getCode('swift', { context: 'value' })
    const cppVectorType = this.getCode('swift', { context: 'value' })
    const swiftToCppItemCode = this.itemType.fromSwift('__item')
    let swiftToCppAppendCode: string
    if (this.itemType.isCppTriviallyCopyable) {
      // Moving would only copy, and std::vector<bool> has no push_back(T&&).
      swiftToCppAppendCode = `
__vector.push_back(${swiftToCppItemCode})
`.trim()
    } else {
      swiftToCppAppendCode = `
__vector.push_back(consuming: ${swiftToCppItemCode})
`.trim()
    }
    return `
{ (__array: ${swiftArrayType}) -> ${cppVectorType} in
  var __vector = bridge.create_${alias}(__array.count)
  for __item in __array {
    ${indent(swiftToCppAppendCode, '    ')}
  }
  return __vector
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
    return this.itemType.getExtraFiles()
  }

  get requiredCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const vectorType = this.getCode('c++', { context: 'value' })
    const imports = this.getRequiredImports('c++', 'declaration')
    let vectorHelpersCode: string
    if (this.itemType.isBulkCopyable === true) {
      const itemType = this.itemType.getCode('c++', { context: 'value' })
      vectorHelpersCode = `
using ${alias} = ${vectorType};
inline ${alias} copy_${alias}(const ${itemType}* NULLABLE data, size_t size) noexcept {
  return ${alias}(data, data + size);
}
inline void copy_${alias}_to(const ${alias}& vector, ${itemType}* NON_NULL out) noexcept {
  std::copy(vector.begin(), vector.end(), out);
}
`.trim()
      imports.push(
        {
          language: 'c++',
          declaration: { name: 'algorithm', space: 'system' },
        },
        {
          language: 'c++',
          declaration: {
            name: 'NitroModulesCxx/NitroDefines.hpp',
            space: 'system',
          },
        }
      )
    } else {
      vectorHelpersCode = `
using ${alias} = ${vectorType};
inline ${alias} create_${alias}(size_t size) noexcept {
  ${alias} vector;
  vector.reserve(size);
  return vector;
}
`.trim()
    }
    return [
      ...this.itemType.requiredCppHelpers,
      {
        header: {
          code: vectorHelpersCode,
          requiredImports: imports,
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
        imports.push(...this.itemType.getRequiredImports(language, context), {
          language: language,
          declaration: { name: 'vector', space: 'system' },
        })
        break
      case 'swift':
        imports.push(...getSwiftBridgeImports())
        break
    }
    return imports
  }
}
