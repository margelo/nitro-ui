import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/NativeURL'

@Android({
  language: 'c++',
  implementation: {
    className: 'HybridNativeURL',
    include: '<ReactNitroCore/HybridNativeURL.hpp>',
  },
})
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridNativeURL',
    include: '<ReactNitroCore/HybridNativeURL.hpp>',
  },
})
export declare class NativeURL extends HybridObject {
  static parse(input: string, base?: string): NativeURL | undefined
  static canParse(input: string, base?: string): boolean
  readonly origin: string
  readonly href: string
  setHref(value: string): boolean
  protocol: string
  username: string
  password: string
  host: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
}
