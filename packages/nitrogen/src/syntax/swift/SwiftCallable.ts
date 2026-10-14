import type { SourceImport } from '../SourceFile.js'

export interface SwiftArgument {
  name: string
  code: string
}

export interface SwiftCallableBridgeCode {
  swiftImports: SourceImport<'swift'>[]
  cppHeaderDeclarations: string[]
  cppMethodImplementations: string[]
  swiftMethodImplementations: string[]
  cppMethodRegistrations: string[]
}

/** A method or constructor with Swift-specific bridge generation. */
export interface SwiftCallable {
  getBridgeCode(): SwiftCallableBridgeCode
}
