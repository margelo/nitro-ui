import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Image'

/**
 * Represents the pixel ordering format of the literal bytes in memory.
 * - `ARGB`: `[alpha, red, green, blue]`
 * - `BGRA`: `[blue, green, red, alpha]`
 * - `ABGR`: `[alpha, blue, green, red]`
 * - `RGBA`: `[red, green, blue, alpha]`
 * - `XRGB`: `[skip, red, green, blue]`
 * - `BGRX`: `[blue, green, red, skip]`
 * - `XBGR`: `[skip, blue, green, red]`
 * - `RGBX`: `[red, green, blue, skip]`
 * - `RGB`: `[red, green, blue]`
 * - `BGR`: `[blue, green, red]`
 * - `unknown`: Unknown pixel format.
 *
 * `A` means alpha, `X` means placeholder - skip alpha.
 *
 * @note Native config names do not always describe the byte order in memory.
 * For example, Android's [`Bitmap.Config.ARGB_8888`](https://developer.android.com/reference/android/graphics/Bitmap.Config)
 * is named after the "`0xAARRGGBB`" `Int` packing used by `getPixel()`/`setPixel()` - but the Bitmap's actual
 * memory is laid out as `[R, G, B, A]` bytes. Since raw pixel data is exported as a raw
 * memory copy, a `Bitmap` in `ARGB_8888` config returns `RGBA` here in Nitro Image.
 */
export type PixelFormat =
  | 'ARGB'
  | 'BGRA'
  | 'ABGR'
  | 'RGBA'
  | 'XRGB'
  | 'BGRX'
  | 'XBGR'
  | 'RGBX'
  | 'RGB'
  | 'BGR'
  | 'unknown'

/**
 * Describes the format of an encoded Image.
 */
export type ImageFormat = 'jpg' | 'png' | 'heic'

/**
 * Describes raw pixel data (`buffer`) with `width`, `height` and `pixelFormat`.
 */
export interface RawPixelData {
  buffer: ArrayBuffer
  width: number
  height: number
  pixelFormat: PixelFormat
}

/**
 * Describes encoded image data (`buffer`) with `width`, `height` and `imageFormat`.
 */
export interface EncodedImageData {
  buffer: ArrayBuffer
  width: number
  height: number
  imageFormat: ImageFormat
}

/**
 * A native Image instance.
 */
@Android({
  language: 'kotlin',
  implementedInterfaces: [{ interface: 'NativeImage', package: 'com.margelo.nitro.renderer' }],
  implementation: { className: 'HybridImage' },
})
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

  /**
   * Returns {@linkcode RawPixelData} containing the raw pixel data of the Image in an {@linkcode ArrayBuffer}.
   * @note The returned {@linkcode PixelFormat} describes the literal byte order in memory -
   * always read it instead of assuming a fixed format. It is typically
   * {@linkcode PixelFormat | 'RGBA'} on Android (the memory layout of `ARGB_8888` Bitmaps),
   * and {@linkcode PixelFormat | 'BGRA'} on iOS - but it can differ per image.
   * @param allowGpu If `allowGpu` is set to `true`, the returned buffer might
   * be a `HardwareBuffer` (a GPU-buffer) on Android. By default, it is `false`.
   * @example
   * ```ts
   * const rawData = image.toRawPixelData()
   * const data = new Uint8Array(rawData.buffer)
   * let r, g, b
   * if (rawData.pixelFormat === 'BGRA') {
   *   r = data[2]
   *   g = data[1]
   *   b = data[0]
   * } else if (rawData.pixelFormat === 'RGBA') {
   *   r = data[0]
   *   g = data[1]
   *   b = data[2]
   * }
   * ```
   */
  toRawPixelData(allowGpu?: boolean): RawPixelData
  toRawPixelDataAsync(allowGpu?: boolean): Promise<RawPixelData>

  /**
   * Returns {@linkcode EncodedImageData} containing the encoded data of an Image in
   * the requested container {@linkcode format}.
   * @note If the requested {@linkcode format} is {@linkcode ImageFormat | 'jpg'}, you can use
   * {@linkcode quality} to compress the image. Quality ranges from `0` (worst) to `100` (best), rounds to the nearest integer, and defaults to `100`. In {@linkcode ImageFormat | 'png'}, the
   * {@linkcode quality} flag is ignored.
   * @throws If {@linkcode quality} is outside the `0...100` range.
   * @example
   * ```ts
   * const compressed = image.toEncodedImageData('jpg', 70)
   * ```
   */
  toEncodedImageData(format: ImageFormat, quality?: number): EncodedImageData
  toEncodedImageDataAsync(
    format: ImageFormat,
    quality?: number,
  ): Promise<EncodedImageData>

  /**
   * Encodes this Image in the requested {@linkcode ImageFormat} and returns the encoded bytes as a Base64 string.
   * @note This method re-encodes the current Image. It does not return the original file bytes or preserve all original metadata.
   * @note The returned string uses standard padded Base64 without line breaks or a data URL prefix.
   * @param format The {@linkcode ImageFormat} to use for encoding this Image.
   * @param quality The target Image quality from `0` (worst quality/highest compression) to `100` (best quality/least compression), rounded to the nearest integer. Defaults to `100`. {@linkcode quality} is ignored for non-compressible {@linkcode ImageFormat}s, such as {@linkcode ImageFormat | 'png'}.
   * @throws If {@linkcode quality} is outside the `0...100` range.
   * @example
   * ```ts
   * const base64 = await image.toBase64Async('jpg', 80)
   * const dataUrl = `data:image/jpeg;base64,${base64}`
   * ```
   */
  toBase64Async(format: ImageFormat, quality?: number): Promise<string>

  /**
   * Resizes this Image into a new image with the new given {@linkcode width} and {@linkcode height}.
   * @example
   * ```ts
   * const smaller = image.resize(image.width / 2, image.height / 2)
   * ```
   */
  resize(width: number, height: number): Image
  resizeAsync(width: number, height: number): Promise<Image>

  /**
   * Rotates this Image by the given {@linkcode degrees} and returns
   * the newly created {@linkcode Image}.
   *
   * @param degrees The degrees to rotate the Image. May be any arbitrary number, and can be negative.
   * @param allowFastFlagRotation When {@linkcode allowFastFlagRotation} is set to `true`, the implementation may choose to only change the orientation flag on the underlying image instead of physically rotating the buffers. This may only work when {@linkcode degrees} is a multiple of `90`, and will only apply rotation when displaying the Image (via view transforms) or exporting it to a file (via EXIF flags). The actual buffer (e.g. obtained via {@linkcode toRawPixelData | toRawPixelData()}) may remain untouched.
   * @example
   * ```ts
   * const upsideDown = image.rotate(180)
   * ```
   */
  rotate(degrees: number, allowFastFlagRotation?: boolean): Image
  rotateAsync(degrees: number, allowFastFlagRotation?: boolean): Promise<Image>

  /**
   * Crops this Image into a new image starting from the source image's {@linkcode startX} and {@linkcode startY} coordinates,
   * up until the source image's {@linkcode endX} and {@linkcode endY} coordinates.
   * @example
   * ```ts
   * const cropped = image.crop(
   *     image.width * 0.1,
   *     image.height * 0.1,
   *     image.width * 0.8,
   *     image.height * 0.8
   * )
   * ```
   */
  crop(startX: number, startY: number, endX: number, endY: number): Image
  cropAsync(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
  ): Promise<Image>

  /**
   * Mirrors this Image horizontally. Left is now right, right is now left.
   */
  mirrorHorizontally(): Image
  mirrorHorizontallyAsync(): Promise<Image>

  /**
   * Saves this image in the given {@linkcode ImageFormat} to the given filesystem {@linkcode path}.
   *
   * @param path A filesystem path including filename and extension - for example: `/tmp/image.jpg`. This is not a URL, so omit the `file://` prefix. The file extension is not authoritative and does not affect encoding/file format, but typically it should match the {@linkcode ImageFormat} passed to the {@linkcode format} parameter.
   *
   * @param format The {@linkcode ImageFormat} to use for encoding this Image to a file.
   *
   * @param quality The target Image quality to use, from `0` (worst quality/highest compression) to `100` (best quality/least compression), rounded to the nearest integer. Defaults to `100`. {@linkcode quality} is ignored for non-compressible {@linkcode ImageFormat}s, such as {@linkcode ImageFormat | 'png'}.
   * @throws If {@linkcode quality} is outside the `0...100` range.
   *
   * @example
   * ```ts
   * const path = '/tmp/image.jpg'
   * await image.saveToFileAsync(path, 'jpg', 80)
   * ```
   */
  saveToFileAsync(
    path: string,
    format: ImageFormat,
    quality?: number,
  ): Promise<void>
  /**
   * Saves this image in the given {@linkcode ImageFormat} to a temporary file, and returns its filesystem path.
   *
   * @param format The {@linkcode ImageFormat} to use for encoding this Image to a file. The given {@linkcode ImageFormat} will also be used as the generated file's extension.
   *
   * @param quality The target Image quality to use, from `0` (worst quality/highest compression) to `100` (best quality/least compression), rounded to the nearest integer. Defaults to `100`. {@linkcode quality} is ignored for non-compressible {@linkcode ImageFormat}s, such as {@linkcode ImageFormat | 'png'}.
   * @throws If {@linkcode quality} is outside the `0...100` range.
   *
   * @returns A filesystem path such as `/tmp/image.jpg`. This is not a URL, so the returned path does not have a `file://` prefix. If another API needs a file URL, prepend `file://`, for example `fetch('file://' + path)`.
   *
   * @example
   * ```ts
   * const path = await image.saveToTemporaryFileAsync('jpg', 80)
   * const response = await fetch(`file://${path}`)
   * ```
   */
  saveToTemporaryFileAsync(
    format: ImageFormat,
    quality?: number,
  ): Promise<string>

  /**
   * Renders the given {@linkcode Image} into a copy of this {@linkcode Image},
   * at the given {@linkcode x} and {@linkcode y} position, scaled to the
   * given {@linkcode width} and {@linkcode height}.
   */
  renderInto(
    image: Image,
    x: number,
    y: number,
    width: number,
    height: number,
  ): Image
  renderIntoAsync(
    image: Image,
    x: number,
    y: number,
    width: number,
    height: number,
  ): Promise<Image>
}
