import { browser, cssColor, HybridObject, reportUIError, webHostConfig } from 'nitro-ui-web'
import type { EncodedImageData, Image, ImageFormat, PixelFormat, RawPixelData } from '../src/specs/Image/Image.nitro'
import type { Color, ImageFactory } from '../src/specs/Image/ImageFactory.nitro'
import type { ImageLoader, ImageLoaderOptions, ImageSource } from '../src/specs/Image/ImageLoader.nitro'
import type { DropShadowOptions, ImageDecodeSize, ImageView, ResizeMode } from '../src/specs/Image/ImageView.nitro'
import type { View } from '../src/specs/View.nitro'
import { WebView } from './View'

const noFileSystem = 'The web platform has no file system. Load images from encoded data or app resources instead.'

type DrawableSource = HTMLCanvasElement | ImageBitmap | HTMLImageElement

function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('This browser cannot create a 2D canvas.')
  return { canvas: canvas, context: context }
}

function validateQuality(quality: number | undefined): number {
  const value = quality ?? 100
  if (Number.isFinite(value) === false || value < 0 || value > 100) {
    throw new RangeError(`Invalid image quality ${value}: expected a number from 0 to 100.`)
  }
  return Math.round(value)
}

function mimeType(format: ImageFormat): string {
  switch (format) {
    case 'jpg': return 'image/jpeg'
    case 'png': return 'image/png'
    case 'heic': throw new Error('Browsers cannot encode HEIC images. Use jpg or png.')
  }
}

function base64Bytes(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (const [index, character] of Array.from(binary).entries()) bytes[index] = character.charCodeAt(0)
  return bytes.buffer
}

/** Runs a synchronous image operation as a promise that rejects with its error. */
function later<T>(operation: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    browser.setTimeout(() => {
      try {
        resolve(operation())
      } catch (error) {
        reject(error)
      }
    }, 0)
  })
}

/** An image backed by a canvas, bitmap, or SVG element. Sizes are in points; {@linkcode scale} pixels per point. */
export class WebImage extends HybridObject implements Image {
  readonly source: DrawableSource
  readonly pixelWidth: number
  readonly pixelHeight: number
  readonly scale: number

  constructor(source: DrawableSource, pixelWidth: number, pixelHeight: number, scale = 1) {
    super()
    this.source = source
    this.pixelWidth = pixelWidth
    this.pixelHeight = pixelHeight
    this.scale = scale
  }

  get width() {
    return this.pixelWidth / this.scale
  }

  get height() {
    return this.pixelHeight / this.scale
  }

  #canvas() {
    const { canvas, context } = createCanvas(this.pixelWidth, this.pixelHeight)
    context.drawImage(this.source, 0, 0, canvas.width, canvas.height)
    return { canvas: canvas, context: context }
  }

  #derived(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): WebImage {
    const { canvas, context } = createCanvas(width * this.scale, height * this.scale)
    context.scale(this.scale, this.scale)
    draw(context)
    return new WebImage(canvas, canvas.width, canvas.height, this.scale)
  }

  toRawPixelData(_allowGpu?: boolean): RawPixelData {
    const { canvas, context } = this.#canvas()
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    // Canvas pixels are straight alpha; Nitro raw pixel data is premultiplied.
    for (let offset = 0; offset < pixels.length; offset += 4) {
      const alpha = (pixels[offset + 3] ?? 255) / 255
      pixels[offset] = Math.round((pixels[offset] ?? 0) * alpha)
      pixels[offset + 1] = Math.round((pixels[offset + 1] ?? 0) * alpha)
      pixels[offset + 2] = Math.round((pixels[offset + 2] ?? 0) * alpha)
    }
    return { buffer: pixels.buffer, width: canvas.width, height: canvas.height, pixelFormat: 'RGBA' }
  }

  toRawPixelDataAsync(allowGpu?: boolean) {
    return later(() => this.toRawPixelData(allowGpu))
  }

  #dataURL(format: ImageFormat, quality?: number) {
    const value = validateQuality(quality)
    const { canvas } = this.#canvas()
    return { canvas: canvas, url: canvas.toDataURL(mimeType(format), value / 100) }
  }

  toEncodedImageData(format: ImageFormat, quality?: number): EncodedImageData {
    const { canvas, url } = this.#dataURL(format, quality)
    const base64 = url.slice(url.indexOf(',') + 1)
    return { buffer: base64Bytes(base64), width: canvas.width, height: canvas.height, imageFormat: format }
  }

  toEncodedImageDataAsync(format: ImageFormat, quality?: number) {
    return later(() => this.toEncodedImageData(format, quality))
  }

  toBase64Async(format: ImageFormat, quality?: number) {
    return later(() => {
      const { url } = this.#dataURL(format, quality)
      return url.slice(url.indexOf(',') + 1)
    })
  }

  resize(width: number, height: number) {
    if (Number.isFinite(width) === false || Number.isFinite(height) === false || width <= 0 || height <= 0) {
      throw new RangeError(`Invalid image size ${width} x ${height}: expected positive, finite numbers.`)
    }
    return this.#derived(width, height, (context) => context.drawImage(this.source, 0, 0, width, height))
  }

  resizeAsync(width: number, height: number) {
    return later(() => this.resize(width, height))
  }

  rotate(degrees: number, _allowFastFlagRotation?: boolean) {
    if (Number.isFinite(degrees) === false) throw new RangeError(`Invalid rotation ${degrees}: expected a finite number.`)
    const radians = (degrees * Math.PI) / 180
    const sine = Math.abs(Math.sin(radians))
    const cosine = Math.abs(Math.cos(radians))
    const width = this.width * cosine + this.height * sine
    const height = this.width * sine + this.height * cosine
    return this.#derived(width, height, (context) => {
      context.translate(width / 2, height / 2)
      context.rotate(radians)
      context.drawImage(this.source, -this.width / 2, -this.height / 2, this.width, this.height)
    })
  }

  rotateAsync(degrees: number, allowFastFlagRotation?: boolean) {
    return later(() => this.rotate(degrees, allowFastFlagRotation))
  }

  crop(startX: number, startY: number, endX: number, endY: number) {
    const width = endX - startX
    const height = endY - startY
    if ([startX, startY, endX, endY].every(Number.isFinite) === false || width <= 0 || height <= 0) {
      throw new RangeError('Invalid crop rectangle: the end coordinates must be greater than the start coordinates.')
    }
    return this.#derived(width, height, (context) => context.drawImage(this.source, -startX, -startY, this.width, this.height))
  }

  cropAsync(startX: number, startY: number, endX: number, endY: number) {
    return later(() => this.crop(startX, startY, endX, endY))
  }

  mirrorHorizontally() {
    return this.#derived(this.width, this.height, (context) => {
      context.translate(this.width, 0)
      context.scale(-1, 1)
      context.drawImage(this.source, 0, 0, this.width, this.height)
    })
  }

  mirrorHorizontallyAsync() {
    return later(() => this.mirrorHorizontally())
  }

  saveToFileAsync(_path: string, _format: ImageFormat, _quality?: number): Promise<void> {
    return Promise.reject(new Error(noFileSystem))
  }

  saveToTemporaryFileAsync(_format: ImageFormat, _quality?: number): Promise<string> {
    return Promise.reject(new Error(noFileSystem))
  }

  renderInto(image: Image, x: number, y: number, width: number, height: number) {
    if ((image instanceof WebImage) === false) throw new Error('Expected an image created by the web renderer.')
    return this.#derived(this.width, this.height, (context) => {
      context.drawImage(this.source, 0, 0, this.width, this.height)
      context.drawImage(image.source, x, y, width, height)
    })
  }

  renderIntoAsync(image: Image, x: number, y: number, width: number, height: number) {
    return later(() => this.renderInto(image, x, y, width, height))
  }
}

const channelOrders: Record<Exclude<PixelFormat, 'unknown'>, { bytes: number; red: number; green: number; blue: number; alpha?: number }> = {
  ARGB: { bytes: 4, alpha: 0, red: 1, green: 2, blue: 3 },
  BGRA: { bytes: 4, blue: 0, green: 1, red: 2, alpha: 3 },
  ABGR: { bytes: 4, alpha: 0, blue: 1, green: 2, red: 3 },
  RGBA: { bytes: 4, red: 0, green: 1, blue: 2, alpha: 3 },
  XRGB: { bytes: 4, red: 1, green: 2, blue: 3 },
  BGRX: { bytes: 4, blue: 0, green: 1, red: 2 },
  XBGR: { bytes: 4, blue: 1, green: 2, red: 3 },
  RGBX: { bytes: 4, red: 0, green: 1, blue: 2 },
  RGB: { bytes: 3, red: 0, green: 1, blue: 2 },
  BGR: { bytes: 3, blue: 0, green: 1, red: 2 },
}

function imageFromRawPixels(data: RawPixelData): WebImage {
  if (data.pixelFormat === 'unknown') throw new Error('Cannot read raw pixel data in an unknown pixel format.')
  const order = channelOrders[data.pixelFormat]
  const { width, height } = data
  if (Number.isInteger(width) === false || Number.isInteger(height) === false || width <= 0 || height <= 0) {
    throw new RangeError(`Invalid raw image size ${width} x ${height}.`)
  }
  const source = new Uint8Array(data.buffer)
  if (source.length < width * height * order.bytes) {
    throw new RangeError(`The raw pixel buffer holds ${source.length} bytes, but ${width} x ${height} ${data.pixelFormat} needs ${width * height * order.bytes}.`)
  }
  const { canvas, context } = createCanvas(width, height)
  const image = context.createImageData(width, height)
  const pixels = image.data
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const input = pixel * order.bytes
    const output = pixel * 4
    const alpha = order.alpha === undefined ? 255 : source[input + order.alpha] ?? 255
    // Raw pixel data is premultiplied; ImageData is straight alpha.
    const unpremultiply = (value: number) => alpha === 0 ? 0 : Math.min(255, Math.round((value * 255) / alpha))
    pixels[output] = unpremultiply(source[input + order.red] ?? 0)
    pixels[output + 1] = unpremultiply(source[input + order.green] ?? 0)
    pixels[output + 2] = unpremultiply(source[input + order.blue] ?? 0)
    pixels[output + 3] = alpha
  }
  context.putImageData(image, 0, 0)
  return new WebImage(canvas, width, height)
}

function looksLikeSVG(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, 512)).trimStart()
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))
}

/** Decodes encoded image bytes. SVGs stay vectors, so they draw sharply at any size. */
export async function decodeImage(data: ArrayBuffer, scale = 1): Promise<WebImage> {
  const bytes = new Uint8Array(data)
  if (looksLikeSVG(bytes)) {
    const url = browser.URL.createObjectURL(new Blob([bytes], { type: 'image/svg+xml' }))
    try {
      const element = new globalThis.Image()
      element.src = url
      await element.decode()
      return new WebImage(element, element.naturalWidth, element.naturalHeight)
    } finally {
      browser.URL.revokeObjectURL(url)
    }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(new Blob([bytes]))
  } catch (error) {
    throw new Error('The data is not an image format this browser can decode.', { cause: error })
  }
  return new WebImage(bitmap, bitmap.width, bitmap.height, scale)
}

const resourceCache = new Map<string, Promise<WebImage>>()
const loadedResources = new Map<string, WebImage>()

function resourceScale(file: string): number {
  const match = /@(\d+(?:\.\d+)?)x\.[^.]+$/.exec(file)
  if (match === null) return 1
  return Number(match[1])
}

/** Picks the smallest bitmap variant that is at least as dense as the display, or the densest one. */
function resourceFile(files: readonly string[]): string | undefined {
  const density = globalThis.devicePixelRatio || 1
  const sorted = [...files].sort((first, second) => resourceScale(first) - resourceScale(second))
  return sorted.find((file) => resourceScale(file) >= density) ?? sorted.at(-1)
}

export function loadResource(name: string): Promise<WebImage> {
  const cached = resourceCache.get(name)
  if (cached !== undefined) return cached
  const promise = (async () => {
    const config = webHostConfig()
    const files = config.resources.get(name)
    const file = files === undefined ? undefined : resourceFile(files)
    if (file === undefined) throw new Error(`Failed to load image resource ${name}.`)
    const url = new browser.URL(file, config.assetsURL).href
    const response = await browser.fetch(url)
    if (response.ok === false) throw new Error(`${url} returned HTTP ${response.status}.`)
    const image = await decodeImage(await response.arrayBuffer(), resourceScale(file))
    loadedResources.set(name, image)
    return image
  })()
  promise.catch(() => resourceCache.delete(name))
  resourceCache.set(name, promise)
  return promise
}

function channel(value: number | undefined, fallback: number) {
  return Math.round(Math.min(1, Math.max(0, value ?? fallback)) * 255)
}

export class WebImageFactory extends HybridObject implements ImageFactory {
  static createBlankImage(width: number, height: number, enableAlpha: boolean, fill?: Color): Image {
    if (Number.isFinite(width) === false || Number.isFinite(height) === false || width <= 0 || height <= 0) {
      throw new RangeError(`Invalid image size ${width} x ${height}: expected positive, finite numbers.`)
    }
    const { canvas, context } = createCanvas(width, height)
    if (fill !== undefined || enableAlpha === false) {
      const alpha = enableAlpha ? channel(fill?.a, 1) : 255
      const color = ((channel(fill?.r, 0) * 0x1000000) + (channel(fill?.g, 0) << 16) + (channel(fill?.b, 0) << 8) + alpha) >>> 0
      context.fillStyle = cssColor(color)
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    return new WebImage(canvas, canvas.width, canvas.height)
  }

  static createBlankImageAsync(width: number, height: number, enableAlpha: boolean, fill?: Color) {
    return later(() => WebImageFactory.createBlankImage(width, height, enableAlpha, fill))
  }

  static loadFromFile(_filePath: string): Image {
    throw new Error(noFileSystem)
  }

  static loadFromFileAsync(_filePath: string): Promise<Image> {
    return Promise.reject(new Error(noFileSystem))
  }

  static loadFromResources(name: string): Image {
    const loaded = loadedResources.get(name)
    if (loaded !== undefined) return loaded
    throw new Error(`Image resource ${name} isn't loaded yet. Browsers load images asynchronously, so use loadFromResourcesAsync().`)
  }

  static loadFromResourcesAsync(name: string): Promise<Image> {
    return loadResource(name)
  }

  static hasResource(name: string) {
    return webHostConfig().resources.has(name)
  }

  static loadFromSymbol(symbolName: string): Image {
    throw new Error(`Cannot load the symbol ${symbolName}: SF Symbols are only available on iOS.`)
  }

  static loadFromRawPixelData(data: RawPixelData, _allowGpu?: boolean): Image {
    return imageFromRawPixels(data)
  }

  static loadFromRawPixelDataAsync(data: RawPixelData, allowGpu?: boolean) {
    return later(() => WebImageFactory.loadFromRawPixelData(data, allowGpu))
  }

  static loadFromEncodedImageData(_data: ArrayBuffer): Image {
    throw new Error('Browsers decode images asynchronously. Use loadFromEncodedImageDataAsync().')
  }

  static loadFromEncodedImageDataAsync(data: ArrayBuffer): Promise<Image> {
    return decodeImage(data)
  }
}

export class WebImageLoader extends HybridObject implements ImageLoader {
  #load: (() => Promise<ImageSource>) | undefined
  readonly #allowCaching: boolean
  #cached: Promise<WebImage> | undefined
  readonly #requests = new WeakMap<WebImageView, object>()

  constructor(load: () => Promise<ImageSource>, options?: ImageLoaderOptions) {
    super()
    this.#load = load
    this.#allowCaching = options?.allowCaching ?? true
  }

  #image(): Promise<WebImage> {
    if (this.#cached !== undefined) return this.#cached
    const load = this.#load
    if (load === undefined) return Promise.reject(new Error('This image loader was disposed.'))
    const promise = (async () => {
      const source = await load()
      if (source instanceof WebImage) return source
      if (source instanceof ArrayBuffer) return decodeImage(source)
      if ('resourceName' in source) return loadResource(source.resourceName)
      throw new Error('Expected an image created by the web renderer.')
    })()
    if (this.#allowCaching) {
      this.#cached = promise
      promise.catch(() => {
        if (this.#cached === promise) this.#cached = undefined
      })
    }
    return promise
  }

  loadImage(): Promise<Image> {
    return this.#image()
  }

  requestImage(forView: ImageView) {
    if ((forView instanceof WebImageView) === false) throw new Error('Expected an image view created by the web renderer.')
    const token = {}
    this.#requests.set(forView, token)
    this.#image().then((image) => {
      if (this.#requests.get(forView) === token) forView.showImage(image)
    }, (error: unknown) => {
      if (this.#requests.get(forView) === token) reportUIError(error)
    })
  }

  dropImage(forView: ImageView) {
    if ((forView instanceof WebImageView) === false) return
    this.#requests.delete(forView)
    forView.showImage(undefined)
  }

  override dispose() {
    this.#load = undefined
    this.#cached = undefined
  }
}

export class WebImageView extends WebView implements ImageView {
  readonly #canvas = document.createElement('canvas')
  #image: Image | ImageLoader | undefined
  #resizeMode: ResizeMode | undefined
  #decodeSize: ImageDecodeSize | undefined
  #recyclingKey: string | undefined
  #shown: WebImage | undefined
  #tint: number | undefined
  #loader: WebImageLoader | undefined
  #needsImageUpdate = false
  #resetBeforeLoad = false
  #visibility: IntersectionObserver | undefined
  #frameRequest: number | undefined

  constructor() {
    super()
    this.#canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;'
    this.element.append(this.#canvas)
  }

  protected override acceptChild(_child: View): never {
    throw new Error('WebImageView does not support children!')
  }

  get image() {
    return this.#image
  }

  set image(value: Image | ImageLoader | undefined) {
    if (value === this.#image) return
    this.#image = value
    this.#needsImageUpdate = true
  }

  get resizeMode() {
    return this.#resizeMode
  }

  set resizeMode(value: ResizeMode | undefined) {
    this.#resizeMode = value
    this.#scheduleDraw()
  }

  get decodeSize() {
    return this.#decodeSize
  }

  set decodeSize(value: ImageDecodeSize | undefined) {
    this.#decodeSize = value
  }

  get recyclingKey() {
    return this.#recyclingKey
  }

  set recyclingKey(value: string | undefined) {
    if (value === this.#recyclingKey) return
    this.#recyclingKey = value
    this.#resetBeforeLoad = true
    this.#needsImageUpdate = true
  }

  setDropShadows(shadows: DropShadowOptions[]) {
    const filters = shadows.map((shadow) => {
      const values = [shadow.offsetX, shadow.offsetY, shadow.standardDeviation]
      if (values.every(Number.isFinite) === false || shadow.standardDeviation < 0) {
        throw new Error('Drop shadow offsets must be finite and the standard deviation must be finite and non-negative.')
      }
      // CSS takes a blur radius, which is twice the standard deviation.
      return `drop-shadow(${shadow.offsetX}px ${shadow.offsetY}px ${shadow.standardDeviation * 2}px ${cssColor(shadow.color)})`
    })
    if (filters.length === 0) {
      this.#canvas.style.removeProperty('filter')
    } else {
      this.#canvas.style.filter = filters.join(' ')
    }
  }

  setTintColor(color?: number) {
    if (color !== undefined) cssColor(color)
    this.#tint = color
    this.#scheduleDraw()
  }

  override afterUpdate() {
    if (this.#needsImageUpdate === false) return
    this.#needsImageUpdate = false
    const previousLoader = this.#loader
    this.#loader = undefined
    previousLoader?.dropImage(this)
    if (this.#resetBeforeLoad) {
      this.showImage(undefined)
      this.#resetBeforeLoad = false
    }
    const image = this.#image
    if (image === undefined) {
      this.showImage(undefined)
      return
    }
    if (image instanceof WebImage) {
      this.showImage(image)
      return
    }
    if ((image instanceof WebImageLoader) === false) throw new Error('Expected an image or image loader created by the web renderer.')
    this.#loader = image
    this.#observeVisibility()
  }

  /** Requests the loader's image once the view comes near the viewport, like UIKit waits for a window. */
  #observeVisibility() {
    if (this.#visibility === undefined) {
      this.#visibility = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting) === false) return
        this.#visibility?.disconnect()
        this.#loader?.requestImage(this)
      }, { rootMargin: '100%' })
    }
    this.#visibility.disconnect()
    this.#visibility.observe(this.element)
  }

  showImage(image: WebImage | undefined) {
    this.#shown = image
    this.#scheduleDraw()
  }

  protected override frameChanged() {
    this.#draw()
  }

  override dispose() {
    this.#visibility?.disconnect()
    this.#loader?.dropImage(this)
    this.#loader = undefined
    this.#image = undefined
    this.#shown = undefined
    this.#draw()
  }

  #scheduleDraw() {
    if (this.#frameRequest !== undefined) return
    this.#frameRequest = browser.requestAnimationFrame(() => {
      this.#frameRequest = undefined
      this.#draw()
    })
  }

  #draw() {
    const canvas = this.#canvas
    const density = globalThis.devicePixelRatio || 1
    const { width, height } = this.frame
    const pixelWidth = Math.max(1, Math.ceil(width * density))
    const pixelHeight = Math.max(1, Math.ceil(height * density))
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight
    const context = canvas.getContext('2d')
    if (context === null) return
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, pixelWidth, pixelHeight)
    const image = this.#shown
    if (image === undefined || width <= 0 || height <= 0) return
    context.scale(density, density)
    const rect = fit(this.#resizeMode ?? 'cover', image.width, image.height, width, height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image.source, rect.x, rect.y, rect.width, rect.height)
    const tint = this.#tint
    if (tint !== undefined) {
      context.globalCompositeOperation = 'source-in'
      context.fillStyle = cssColor(tint)
      context.fillRect(0, 0, width, height)
      context.globalCompositeOperation = 'source-over'
    }
  }
}

function fit(mode: ResizeMode, imageWidth: number, imageHeight: number, width: number, height: number) {
  let drawWidth: number
  let drawHeight: number
  if (mode === 'stretch' || imageWidth <= 0 || imageHeight <= 0) {
    drawWidth = width
    drawHeight = height
  } else if (mode === 'center') {
    drawWidth = imageWidth
    drawHeight = imageHeight
  } else {
    const widthRatio = width / imageWidth
    const heightRatio = height / imageHeight
    const ratio = mode === 'cover' ? Math.max(widthRatio, heightRatio) : Math.min(widthRatio, heightRatio)
    drawWidth = imageWidth * ratio
    drawHeight = imageHeight * ratio
  }
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight }
}
