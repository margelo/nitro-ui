import { WebHybridObject } from 'react-nitro-core/web'
import type { EncodedImageData, Image as ImageSpec, ImageFormat, PixelFormat, RawPixelData } from '../../specs/Image/Image.nitro'

export type DrawableSource = HTMLImageElement | HTMLCanvasElement | ImageBitmap

const objectURLs = typeof FinalizationRegistry === 'undefined' ? undefined : new FinalizationRegistry<string>((url) => URL.revokeObjectURL(url))

function mimeType(format: ImageFormat): string {
  if (format === 'heic') throw new Error('HEIC encoding is not available on the web.')
  return format === 'jpg' ? 'image/jpeg' : 'image/png'
}

function encoderQuality(quality: number | undefined): number {
  const value = quality ?? 100
  if (Number.isFinite(value) === false || value < 0 || value > 100) throw new RangeError('Image quality must be between 0 and 100.')
  return Math.round(value) / 100
}

function canvas(width: number, height: number): HTMLCanvasElement {
  const element = document.createElement('canvas')
  element.width = Math.max(1, Math.round(width))
  element.height = Math.max(1, Math.round(height))
  return element
}

function context(element: HTMLCanvasElement): CanvasRenderingContext2D {
  const context2d = element.getContext('2d', { willReadFrequently: true })
  if (context2d === null) throw new Error('Canvas 2D is not available.')
  return context2d
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (const [index, character] of Array.from(binary).entries()) bytes[index] = character.charCodeAt(0)
  return bytes.buffer
}

function sourceSize(source: DrawableSource): { width: number; height: number } {
  if (source instanceof HTMLImageElement) return { width: source.naturalWidth, height: source.naturalHeight }
  return { width: source.width, height: source.height }
}

/** A decoded image backed by an `<img>`, canvas, or bitmap, implementing the native {@linkcode ImageSpec}. */
export class WebImage extends WebHybridObject implements ImageSpec {
  readonly source: DrawableSource
  #url: string | undefined
  #urlPromise: Promise<string> | undefined

  constructor(source: DrawableSource, url?: string) {
    super()
    this.source = source
    this.#url = url
  }

  get width(): number {
    return sourceSize(this.source).width
  }

  get height(): number {
    return sourceSize(this.source).height
  }

  /** A URL an element can display, created from the pixels when the image has no source URL. */
  displayURL(): Promise<string> {
    if (this.#url !== undefined) return Promise.resolve(this.#url)
    this.#urlPromise ??= new Promise<string>((resolve, reject) => {
      this.#canvas().toBlob((blob) => {
        if (blob === null) {
          reject(new Error('Could not encode the image.'))
          return
        }
        const url = URL.createObjectURL(blob)
        objectURLs?.register(this, url)
        this.#url = url
        resolve(url)
      }, 'image/png')
    })
    return this.#urlPromise
  }

  get knownURL(): string | undefined {
    return this.#url
  }

  #canvas(width = this.width, height = this.height): HTMLCanvasElement {
    const element = canvas(width, height)
    context(element).drawImage(this.source, 0, 0, element.width, element.height)
    return element
  }

  toRawPixelData(_allowGpu?: boolean): RawPixelData {
    const element = this.#canvas()
    const data = context(element).getImageData(0, 0, element.width, element.height)
    const pixelFormat: PixelFormat = 'RGBA'
    return { buffer: data.data.slice().buffer, width: element.width, height: element.height, pixelFormat: pixelFormat }
  }

  async toRawPixelDataAsync(allowGpu?: boolean): Promise<RawPixelData> {
    return this.toRawPixelData(allowGpu)
  }

  toEncodedImageData(format: ImageFormat, quality?: number): EncodedImageData {
    const type = mimeType(format)
    const element = this.#canvas()
    const url = element.toDataURL(type, encoderQuality(quality))
    const buffer = base64ToBuffer(url.slice(url.indexOf(',') + 1))
    return { buffer: buffer, width: element.width, height: element.height, imageFormat: format }
  }

  async toEncodedImageDataAsync(format: ImageFormat, quality?: number): Promise<EncodedImageData> {
    const type = mimeType(format)
    const element = this.#canvas()
    const blob = await new Promise<Blob>((resolve, reject) => {
      element.toBlob((result) => {
        if (result === null) reject(new Error('Could not encode the image.'))
        else resolve(result)
      }, type, encoderQuality(quality))
    })
    return { buffer: await blob.arrayBuffer(), width: element.width, height: element.height, imageFormat: format }
  }

  async toBase64Async(format: ImageFormat, quality?: number): Promise<string> {
    const url = this.#canvas().toDataURL(mimeType(format), encoderQuality(quality))
    return url.slice(url.indexOf(',') + 1)
  }

  resize(width: number, height: number): ImageSpec {
    if (width <= 0 || height <= 0) throw new RangeError('Image dimensions must be positive.')
    return new WebImage(this.#canvas(width, height))
  }

  async resizeAsync(width: number, height: number): Promise<ImageSpec> {
    return this.resize(width, height)
  }

  rotate(degrees: number, _allowFastFlagRotation?: boolean): ImageSpec {
    const radians = degrees * Math.PI / 180
    const sin = Math.abs(Math.sin(radians))
    const cos = Math.abs(Math.cos(radians))
    const width = this.width * cos + this.height * sin
    const height = this.width * sin + this.height * cos
    const element = canvas(width, height)
    const context2d = context(element)
    context2d.translate(element.width / 2, element.height / 2)
    context2d.rotate(radians)
    context2d.drawImage(this.source, -this.width / 2, -this.height / 2)
    return new WebImage(element)
  }

  async rotateAsync(degrees: number, allowFastFlagRotation?: boolean): Promise<ImageSpec> {
    return this.rotate(degrees, allowFastFlagRotation)
  }

  crop(startX: number, startY: number, endX: number, endY: number): ImageSpec {
    const width = endX - startX
    const height = endY - startY
    if (width <= 0 || height <= 0 || startX < 0 || startY < 0 || endX > this.width || endY > this.height) {
      throw new RangeError('The crop rectangle must be inside the image and not empty.')
    }
    const element = canvas(width, height)
    context(element).drawImage(this.source, startX, startY, width, height, 0, 0, width, height)
    return new WebImage(element)
  }

  async cropAsync(startX: number, startY: number, endX: number, endY: number): Promise<ImageSpec> {
    return this.crop(startX, startY, endX, endY)
  }

  mirrorHorizontally(): ImageSpec {
    const element = canvas(this.width, this.height)
    const context2d = context(element)
    context2d.translate(element.width, 0)
    context2d.scale(-1, 1)
    context2d.drawImage(this.source, 0, 0)
    return new WebImage(element)
  }

  async mirrorHorizontallyAsync(): Promise<ImageSpec> {
    return this.mirrorHorizontally()
  }

  async saveToFileAsync(path: string, format: ImageFormat, quality?: number): Promise<void> {
    const encoded = await this.toEncodedImageDataAsync(format, quality)
    const url = URL.createObjectURL(new Blob([encoded.buffer], { type: mimeType(format) }))
    const link = document.createElement('a')
    link.href = url
    link.download = path.split('/').pop() ?? `image.${format}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  async saveToTemporaryFileAsync(format: ImageFormat, quality?: number): Promise<string> {
    const encoded = await this.toEncodedImageDataAsync(format, quality)
    return URL.createObjectURL(new Blob([encoded.buffer], { type: mimeType(format) }))
  }

  renderInto(image: ImageSpec, x: number, y: number, width: number, height: number): ImageSpec {
    if (image instanceof WebImage === false) throw new TypeError('Expected an image created on the web.')
    const element = this.#canvas()
    context(element).drawImage(image.source, x, y, width, height)
    return new WebImage(element)
  }

  async renderIntoAsync(image: ImageSpec, x: number, y: number, width: number, height: number): Promise<ImageSpec> {
    return this.renderInto(image, x, y, width, height)
  }
}

/** Decodes an image URL into a {@linkcode WebImage}. */
export async function decodeURL(url: string): Promise<WebImage> {
  const element = new Image()
  element.decoding = 'async'
  element.src = url
  await element.decode()
  return new WebImage(element, url)
}

/** Decodes encoded bytes into a {@linkcode WebImage} backed by an object URL. */
export async function decodeBytes(data: ArrayBuffer): Promise<WebImage> {
  const url = URL.createObjectURL(new Blob([data]))
  try {
    const image = await decodeURL(url)
    objectURLs?.register(image, url)
    return image
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

export function blankCanvas(width: number, height: number): HTMLCanvasElement {
  return canvas(width, height)
}

export function canvasContext(element: HTMLCanvasElement): CanvasRenderingContext2D {
  return context(element)
}
