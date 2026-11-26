import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/NativeURLSearchParams'

@Android({
  language: 'c++',
  implementation: {
    className: 'HybridNativeURLSearchParams',
    include: '<ReactNitroCore/HybridNativeURLSearchParams.hpp>',
  },
})
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridNativeURLSearchParams',
    include: '<ReactNitroCore/HybridNativeURLSearchParams.hpp>',
  },
})
export declare class NativeURLSearchParams extends HybridObject {
  constructor(query: string)
  readonly size: number
  reset(query: string): void
  append(name: string, value: string): void
  remove(name: string, value?: string): void
  get(name: string): string | undefined
  getAll(name: string): string[]
  has(name: string, value?: string): boolean
  set(name: string, value: string): void
  sort(): void
  serialize(): string
  entry(index: number): [string, string]
}
