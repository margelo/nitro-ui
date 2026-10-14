import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceImport } from '../../SourceFile.js'
import { ArrayBufferType } from '../../types/ArrayBufferType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { getJniReferenceCode, type KotlinType } from './KotlinType.js'

export class KotlinArrayBufferType
  extends ArrayBufferType
  implements KotlinType
{
  readonly needsKotlinConversion = false

  get boxed(): KotlinType {
    return this
  }

  fromKotlin(value: string): string {
    return value
  }
  toKotlin(value: string): string {
    return value
  }
  fromCpp(value: string): string {
    return `JArrayBuffer::wrap(${value})`
  }
  toCpp(value: string): string {
    return `${value}->cthis()->getArrayBuffer()`
  }
  dereferenceToJObject(value: string): string {
    // jni::HybridClass references dereference with .get()
    return `${value}.get()`
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return getJniReferenceCode('JArrayBuffer::javaobject', options.context)
      default:
        return super.getCode(language, options)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    switch (language) {
      case 'c++':
        imports.push({
          language: language,
          declaration: {
            name: 'NitroModules/JArrayBuffer.hpp',
            space: 'system',
          },
        })
        break
    }
    return imports
  }
}
