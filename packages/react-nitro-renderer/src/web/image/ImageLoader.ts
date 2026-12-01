import { WebHybridObject } from 'react-nitro-core/web'
import type { Color, ImageFactory as ImageFactorySpec } from '../../specs/Image/ImageFactory.nitro'
import type { Image as ImageSpec, RawPixelData } from '../../specs/Image/Image.nitro'
import type { ImageLoader as ImageLoaderSpec, ImageLoaderOptions, ImageSource } from '../../specs/Image/ImageLoader.nitro'
import type { ImageView as ImageViewSpec } from '../../specs/Image/ImageView.nitro'
import { blankCanvas, canvasContext, decodeBytes, decodeURL, WebImage } from './WebImage'

const resources = new Map<string, WebImage>()
const pendingResources = new Map<string, Promise<WebImage>>()

/** Resolves a resource name to a URL. Bundled web assets use their served URL as the resource name. */
function resourceURL(name: string): string {
  return name
}

async function loadResource(name: string): Promise<WebImage> {
  const existing = resources.get(name)
  if (existing !== undefined) return existing
  let pending = pendingResources.get(name)
  if (pending === undefined) {
    pending = decodeURL(resourceURL(name)).then((image) => {
      resources.set(name, image)
      pendingResources.delete(name)
      return image
    }, (error: unknown) => {
      pendingResources.delete(name)
      throw error
    })
    pendingResources.set(name, pending)
  }
  return pending
}

async function imageFromSource(source: ImageSource): Promise<WebImage> {
  if (source instanceof WebImage) return source
  if (source instanceof ArrayBuffer) return decodeBytes(source)
  if ('resourceName' in source) return loadResource(source.resourceName)
  throw new TypeError('Expected an image created on the web.')
}

/** Something an {@linkcode ImageView} can display once it loads. */
export interface ImageViewTarget {
  readonly currentImage: ImageSpec | ImageLoaderSpec | undefined
  display(image: WebImage | undefined): void
}

export function isImageViewTarget(view: ImageViewSpec): view is ImageViewSpec & ImageViewTarget {
  return 'display' in view
}

export class ImageLoader extends WebHybridObject implements ImageLoaderSpec {
  readonly #load: () => Promise<ImageSource>
  readonly #options: ImageLoaderOptions
  #cached: Promise<WebImage> | undefined

  constructor(load: () => Promise<ImageSource>, options?: ImageLoaderOptions) {
    super()
    this.#load = load
    this.#options = options ?? {}
  }

  loadWebImage(): Promise<WebImage> {
    if (this.#options.allowCaching === false) return this.#load().then(imageFromSource)
    this.#cached ??= this.#load().then(imageFromSource).catch((error: unknown) => {
      this.#cached = undefined
      throw error
    })
    return this.#cached
  }

  loadImage(): Promise<ImageSpec> {
    return this.loadWebImage()
  }

  requestImage(forView: ImageViewSpec): void {
    if (isImageViewTarget(forView) === false) throw new TypeError('Expected an image view created on the web.')
    this.loadWebImage().then((image) => {
      if (forView.currentImage === this) forView.display(image)
    }, (error: unknown) => {
      console.error(error)
    })
  }

  dropImage(forView: ImageViewSpec): void {
    if (isImageViewTarget(forView) && forView.currentImage === this) forView.display(undefined)
  }
}

function rgbaBytes(data: RawPixelData): Uint8ClampedArray<ArrayBuffer> {
  const source = new Uint8Array(data.buffer)
  const pixels = data.width * data.height
  const output = new Uint8ClampedArray(new ArrayBuffer(pixels * 4))
  const layouts: Record<RawPixelData['pixelFormat'], { size: number; r: number; g: number; b: number; a: number }> = {
    RGBA: { size: 4, r: 0, g: 1, b: 2, a: 3 },
    BGRA: { size: 4, r: 2, g: 1, b: 0, a: 3 },
    ARGB: { size: 4, r: 1, g: 2, b: 3, a: 0 },
    ABGR: { size: 4, r: 3, g: 2, b: 1, a: 0 },
    XRGB: { size: 4, r: 1, g: 2, b: 3, a: -1 },
    BGRX: { size: 4, r: 2, g: 1, b: 0, a: -1 },
    XBGR: { size: 4, r: 3, g: 2, b: 1, a: -1 },
    RGBX: { size: 4, r: 0, g: 1, b: 2, a: -1 },
    RGB: { size: 3, r: 0, g: 1, b: 2, a: -1 },
    BGR: { size: 3, r: 2, g: 1, b: 0, a: -1 },
    unknown: { size: 4, r: 0, g: 1, b: 2, a: 3 },
  }
  const layout = layouts[data.pixelFormat]
  if (source.length < pixels * layout.size) throw new RangeError('The pixel buffer is smaller than width × height.')
  for (let pixel = 0; pixel < pixels; pixel++) {
    const from = pixel * layout.size
    const to = pixel * 4
    output[to] = source[from + layout.r] ?? 0
    output[to + 1] = source[from + layout.g] ?? 0
    output[to + 2] = source[from + layout.b] ?? 0
    output[to + 3] = layout.a === -1 ? 255 : source[from + layout.a] ?? 255
  }
  return output
}

export class ImageFactory extends WebHybridObject {
  static createBlankImage(width: number, height: number, enableAlpha: boolean, fill?: Color): ImageSpec {
    const element = blankCanvas(width, height)
    const context2d = canvasContext(element)
    if (fill !== undefined || enableAlpha === false) {
      const color = fill ?? { r: 0, g: 0, b: 0, a: 1 }
      const alpha = enableAlpha ? color.a ?? 1 : 1
      context2d.fillStyle = `rgba(${color.r * 255}, ${color.g * 255}, ${color.b * 255}, ${alpha})`
      context2d.fillRect(0, 0, element.width, element.height)
    }
    return new WebImage(element)
  }

  static async createBlankImageAsync(width: number, height: number, enableAlpha: boolean, fill?: Color): Promise<ImageSpec> {
    return ImageFactory.createBlankImage(width, height, enableAlpha, fill)
  }

  static loadFromFile(_filePath: string): ImageSpec {
    throw new Error('Synchronous file access is not available on the web. Use loadFromFileAsync with a URL.')
  }

  static loadFromFileAsync(filePath: string): Promise<ImageSpec> {
    return decodeURL(filePath)
  }

  static loadFromResources(name: string): ImageSpec {
    const image = resources.get(name)
    if (image === undefined) throw new Error(`The web resource ${name} has not loaded. Use loadFromResourcesAsync.`)
    return image
  }

  static loadFromResourcesAsync(name: string): Promise<ImageSpec> {
    return loadResource(name)
  }

  static hasResource(name: string): boolean {
    return resources.has(name)
  }

  static loadFromSymbol(symbolName: string): ImageSpec {
    throw new Error(`SF Symbols are not available on the web: ${symbolName}.`)
  }

  static loadFromRawPixelData(data: RawPixelData, _allowGpu?: boolean): ImageSpec {
    const element = blankCanvas(data.width, data.height)
    canvasContext(element).putImageData(new ImageData(rgbaBytes(data), data.width, data.height), 0, 0)
    return new WebImage(element)
  }

  static async loadFromRawPixelDataAsync(data: RawPixelData, allowGpu?: boolean): Promise<ImageSpec> {
    return ImageFactory.loadFromRawPixelData(data, allowGpu)
  }

  static loadFromEncodedImageData(_data: ArrayBuffer): ImageSpec {
    throw new Error('Browsers decode images asynchronously. Use loadFromEncodedImageDataAsync on the web.')
  }

  static loadFromEncodedImageDataAsync(data: ArrayBuffer): Promise<ImageSpec> {
    return decodeBytes(data)
  }
}

ImageFactory satisfies Omit<typeof ImageFactorySpec, 'prototype'>
