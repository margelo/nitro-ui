import { iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageView } from './ImageView.nitro'

export * from '#nitro/ImageLoader'

/**
 * Loads an image for a single {@linkcode ImageView} instance.
 */
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImageLoader'
  },
})
export declare class ImageLoader extends HybridObject {
  public constructor(loadFunc: () => Promise<Image>, allowCaching: boolean)

  /**
   * Imperatively loads this `Image` using the underlying load implementation.
   */
  loadImage(): Promise<Image>

  /**
   * Called by an Image View when it becomes visible.
   * The native implementation must set the `image` on the `imageView` by downcasting it to a concrete type.
   * @param forView The native view type (e.g. `HybridImageView`)
   */
  requestImage(forView: ImageView): void
  /**
   * Called by an Image View when it becomes invisible.
   * The native implementation can remove the `image` on the `imageView` if needed to save memory.
   * @param forView The native view type (e.g. `HybridImageView`)
   */
  dropImage(forView: ImageView): void
}
