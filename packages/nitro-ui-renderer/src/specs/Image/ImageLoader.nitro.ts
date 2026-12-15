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
   * Reuse the loaded image on later requests. Encoded sources are retained so the loader
   * can use the same bytes when the view changes size.
   * @default true
   */
  allowCaching?: boolean
  /**
   * On iOS, decode bitmap images for display before returning them. This moves
   * decompression off the main thread so it doesn't delay a scrolling frame.
   * The loader caches only the selected representation when caching is enabled.
   * Use loadImage() with this option disabled when exporting the original pixels.
   * Android already decodes encoded images when creating the bitmap.
   * @default true
   * @see {@link https://developer.apple.com/documentation/uikit/uiimage/preparefordisplay(completionhandler:)|Apple's asynchronous image preparation}
   * @see {@link https://developer.apple.com/documentation/uikit/uiimage/preparingfordisplay()|Apple's guidance on pixels and display traits}
   */
  decodeOnLoad?: boolean
  /**
   * The image's width in points, if you know it before the image loads, for example from an API response.
   * An `Image` uses it for the dimensions its `layout` leaves open. Pass it together with {@linkcode height}.
   */
  width?: number
  /** The image's height in points. Pass it together with {@linkcode width}. */
  height?: number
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
   * Return encoded bytes or a native resource to let the loader decode at the view's
   * pixel size. A callback returning an already-created Image supplies its pixels directly.
   */
  public constructor(load: () => Promise<ImageSource>, options?: ImageLoaderOptions)

  /**
   * The image's natural width in points, available before the image loads. Imported images have the size of
   * their file. Other loaders have the size passed in their options, or `undefined` without one.
   */
  readonly width?: number
  /** The image's natural height in points. `undefined` when {@linkcode width} is. */
  readonly height?: number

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
