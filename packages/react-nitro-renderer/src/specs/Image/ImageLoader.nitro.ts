import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageView } from './ImageView.nitro'

export * from '#nitro/ImageLoader'

/** A named image in the app's native resources. */
export interface ImageResource {
  resourceName: string
}

export type ImageSource = Image | ArrayBuffer | ImageResource

export interface ImageLoaderOptions {
  /**
   * Reuse the loaded image on later requests. On Android this retains the source
   * and the most recently decoded bitmap, so requesting another size can reuse the bytes.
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
  /**
   * Return encoded bytes or a native resource to let Android decode at the view's
   * pixel size. A callback returning an already-created Image supplies its pixels directly.
   */
  public constructor(load: () => Promise<ImageSource>, options?: ImageLoaderOptions)

  /** Load the original resolution, including after displaying the source in a smaller view. */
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
