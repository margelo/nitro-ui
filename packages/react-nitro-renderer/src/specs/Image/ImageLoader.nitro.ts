import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageView } from './ImageView.nitro'

export * from '#nitro/ImageLoader'

/**
 * Loads an image for one or more {@linkcode ImageView} instances.
 * Concurrent requests share the same in-flight load. When caching is enabled,
 * later requests reuse the loaded image. Hiding one view does not cancel other views' requests.
 * Disposing the loader releases its cache; already-returned requests can still complete.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridImageLoader' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImageLoader'
  },
})
export declare class ImageLoader extends HybridObject {
  /**
   * @param loadFunc Loads the image when no load is pending and no cached image is available.
   * @param allowCaching Whether to retain successful results. Concurrent requests share a load either way.
   */
  public constructor(loadFunc: () => Promise<Image>, allowCaching: boolean)

  /**
   * Imperatively loads this `Image` using the underlying load implementation.
   * Failed loads are not cached; a later call can start a new load.
   */
  loadImage(): Promise<Image>
}
