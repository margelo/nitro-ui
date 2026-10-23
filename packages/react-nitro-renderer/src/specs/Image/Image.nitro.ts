import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Image'

/**
 * A native Image instance.
 */
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImage'
  },
})
export declare class Image extends HybridObject {
  readonly width: number
  readonly height: number
}
