import type { AnyJSON, HybridObject } from 'nitro-modules'

export interface Interop extends HybridObject<{ ios: 'swift' }> {
  title?: string
  echo(value: string): string
  echoArray(values: string[]): string[]
  echoOptional(value?: string): string | undefined
  echoJSON(value: AnyJSON): AnyJSON
  echoNull(value: null): null
  echoBuffer(value: ArrayBuffer): ArrayBuffer
  promiseVoid(): Promise<void>
  promiseNumber(): Promise<number>
  promiseBuffer(): Promise<ArrayBuffer>
  promise(value: string): Promise<string>
}

export interface Counter extends HybridObject<{ ios: 'swift' }> {
  text?: string
  echo(swiftResult: string): string
  fail(): void
  promise(value: string): Promise<string>
}
