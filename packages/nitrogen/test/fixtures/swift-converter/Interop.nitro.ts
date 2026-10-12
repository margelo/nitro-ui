import type { AnyJSON, HybridObject } from 'nitro-modules'

export type Status = 'ok' | 'failed'
export interface NativeFields {
  x: number
  label: string
  tags: string[]
  status: Status
  URL?: string
}
export interface Payload {
  name: string
  tags: string[]
  metadata: Record<string, number>
  onChange: (value: string) => string
}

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
  voidCallback(value: () => void): void
  nullCallback(value: () => null): void
  jsonCallback(value: (json: AnyJSON) => void): void
  numberCallback(value: (x: number) => number): void
  bufferCallback(value: (buffer: ArrayBuffer) => ArrayBuffer): void
  nestedCallback(value: (callback: () => void) => void): void
  callback(value: (input: string) => string): (input: string) => string
  countCallback(value: (input: string) => number): void
  stringCallback(value: () => string): void
  mixedCallback(value: (a: string, b: number, c: string) => string): void
  echoObject(value: Interop): Interop
  objectFromJSON(value: AnyJSON): Interop
  echoStatus(value: Status): Status
  echoRecord(value: Record<string, number>): Record<string, number>
  nestedRecords(value: Record<string, number>[]): Record<string, number>[]
  echoNativeFields(value: NativeFields): NativeFields
  echoVariant(value: string | number): string | number
  bufferVariant(value: ArrayBuffer | string): ArrayBuffer | string
  optionalVariant(value?: string | number): string | number | undefined
  variantPromise(): Promise<string | number>
  variantResult(value: (input: string | number) => string | number): void
  variantCallback(value: (input: string | number) => void): void
  otherVariantCallback(value: (input: boolean | string) => void): void
  echoPayload(value: Payload): Payload
  payloadRecord(value: Record<string, Payload>): Record<string, Payload>
}

export interface Counter extends HybridObject<{ ios: 'swift' }> {
  text?: string
  echo(swiftResult: string): string
  fail(): void
  promise(value: string): Promise<string>
  callback(value: (input: string) => string): string
  echoObject(value: Counter): Counter
  echoStatus(value: Status): Status
  echoRecord(value: Record<string, number>): Record<string, number>
  echoNativeFields(value: NativeFields): NativeFields
  echoVariant(value: string | number): string | number
  bufferVariant(value: ArrayBuffer | string): ArrayBuffer | string
}
