import { Android, iOS } from 'nitro-core'
import type { Image } from './Image.nitro'
import type { ImageLoader } from './ImageLoader.nitro'
import type { View } from '../View.nitro'

export * from '#nitro/ImageView'

/**
 * A resizing mode for fitting an Image inside an Image View.
 * - `cover`: Scale the content to fill the size of the view. Some portion of the content may be clipped to fill the view’s bounds.
 * - `contain`: Scale the content to fit the size of the view by maintaining the aspect ratio. Any remaining area of the view’s bounds is transparent.
 * - `center`: Center the content in the view’s bounds, keeping the proportions the same.
 * - `stretch`: Scale the content to fill the view's bounds, changing the content's aspect ratio if necessary.
 */
export type ResizeMode = 'cover' | 'contain' | 'center' | 'stretch'

export type ImageDecodeSize = 'view' | 'original'

/** Resolved alpha shadow in logical units, with a packed 0xRRGGBBAA color. */
export type DropShadowOptions = {
  offsetX: number
  offsetY: number
  standardDeviation: number
  color: number
}

@Android({
  language: 'kotlin',
  implementedInterfaces: [{ interface: 'NativeImageView', package: 'com.margelo.nitro.renderer' }],
  implementation: { className: 'HybridImageView' },
})
@iOS({
  language: 'swift',
  protocolConformances: [{ protocol: 'NativeImageView' }],
  implementation: {
    className: 'HybridImageView'
  },
})
export declare class ImageView extends View {
  public constructor()

  /** Replaces the ordered drop-shadow filter chain. Pass an empty array to clear. */
  setDropShadows(shadows: DropShadowOptions[]): void

  /**
   * Paints every visible pixel of the image in one color and keeps its alpha.
   * Pass `undefined` to show the image's own colors.
   * @param color A packed 0xRRGGBBAA color.
   */
  setTintColor(color?: number): void

  /**
   * Represents the image actually shown in this Image View.
   * - {@linkcode Image}: Shows a specific in-memory {@linkcode Image}
   * instance. Even when the view goes invisible, the image will still
   * be in-memory.
   * - {@linkcode ImageLoader}: Asynchronously loads an image from the
   * given {@linkcode ImageLoader} into the view when it becomes visible
   * ({@linkcode ImageLoader.requestImage | requestImage(…)}),
   * and drops it again when the view becomes invisible
   * ({@linkcode ImageLoader.dropImage | dropImage(…)}). This is
   * more efficient and works better for Lists.
   * - `undefined`: Shows no image.
   * @default undefined
   */
  image?: Image | ImageLoader
  /**
   * Specifies the resizing mode that will be applied when the Image
   * does not exactly match the Image View's width and height.
   * @see {@linkcode ResizeMode}
   * @default 'cover'
   */
  resizeMode?: ResizeMode
  /**
   * Decodes eligible bitmap sources for the measured view by default. Choose
   * `original` for full-resolution display, for example when magnifying the view.
   * The `center` resize mode always uses the source resolution.
   * @default 'view'
   */
  decodeSize?: ImageDecodeSize
  /**
   * A key that uniquely identifies an Image that should be displayed.
   *
   * If the {@linkcode recyclingKey} changes, the displayed {@linkcode Image}
   * will be cleared to display _nothing_, until the next {@linkcode Image}
   * has been loaded.
   *
   * It is recommended to set this to the {@linkcode Image}'s URL in
   * large lists to prevent the recycled views from displaying
   * stale {@linkcode Image} instances.
   * @default undefined
   * @example
   * ```tsx
   * <NitroImage image={{ url }} recyclingKey={url} />
   * ```
   */
  recyclingKey?: string
}
