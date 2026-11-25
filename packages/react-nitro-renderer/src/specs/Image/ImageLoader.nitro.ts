import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageView } from './ImageView.nitro'

export * from '#nitro/ImageLoader'

export interface ImageLoaderOptions {
  /**
   * Reuse the loaded image on later requests.
   * @default true
   */
  allowCaching?: boolean
  /**
   * On iOS, decode bitmap images for display before returning them. This moves
   * decompression off the main thread so it doesn't delay a scrolling frame.
   * The loader caches only the selected representation when caching is enabled.
   * Set to false for original pixel values, for example when exporting the image.
   * Android already decodes encoded images when creating the bitmap.
   * @default true
   * @see {@link https://developer.apple.com/documentation/uikit/uiimage/preparefordisplay(completionhandler:)|Apple's asynchronous image preparation}
   * @see {@link https://developer.apple.com/documentation/uikit/uiimage/preparingfordisplay()|Apple's guidance on pixels and display traits}
   */
  decodeOnLoad?: boolean
}

/**
 * Loads an image for a single {@linkcode ImageView} instance.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridImageLoader' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImageLoader'
  },
})
export declare class ImageLoader extends HybridObject {
  public constructor(loadFunc: () => Promise<Image>, options?: ImageLoaderOptions)

  /**
   * Load encoded image bytes when the image view becomes visible. Android samples
   * the bitmap during decode using the view's pixel dimensions and resize mode.
   * This reduces memory for large photos displayed in small views. The callback
   * can run again if the view changes size or resize mode. Calling {@linkcode loadImage}
   * directly requests the original resolution.
   */
  static fromEncodedData(loadData: () => Promise<ArrayBuffer>, options?: ImageLoaderOptions): ImageLoader

  /**
   * Imperatively loads this `Image` using the underlying load implementation.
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
