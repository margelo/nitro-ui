import { iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageView } from './ImageView.nitro'

export * from '#nitro/ImageLoader'

/**
 * Loads an image for one or more {@linkcode ImageView} instances.
 * Concurrent requests share the same in-flight load. When caching is enabled,
 * later requests reuse the loaded image. Hiding one view does not cancel other views' requests.
 */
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

  /**
   * Called by an Image View when it becomes visible.
   * Sets the loaded image on the given image view.
   * @param forView The image view receiving the loaded image.
   */
  requestImage(forView: ImageView): void
  /**
   * Called by an Image View when it becomes invisible.
   * The native implementation can remove the `image` on the `imageView` if needed to save memory.
   * @param forView The native view type (e.g. `HybridImageView`)
   */
  dropImage(forView: ImageView): void
}
