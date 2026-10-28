import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Image'

/**
 * A native Image instance.
 */
@iOS({
  language: 'swift',
  protocolConformances: [{ protocol: 'NativeImage' }],
  implementation: {
    className: 'HybridImage'
  },
})
export declare class Image extends HybridObject {
  readonly width: number
  readonly height: number
}
