import type { Image as ImageSpec } from '../../specs/Image/Image.nitro'
import type { ImageLoader as ImageLoaderSpec } from '../../specs/Image/ImageLoader.nitro'
import type { DropShadowOptions, ImageDecodeSize, ImageView as ImageViewSpec, ResizeMode } from '../../specs/Image/ImageView.nitro'
import { colorToCss, dropShadowCss, validateColor } from '../css'
import { ImageLoader, type ImageViewTarget } from '../image/ImageLoader'
import { WebImage } from '../image/WebImage'
import { WebView } from './WebView'

const backgroundSizes: Record<ResizeMode, string> = {
  cover: 'cover',
  contain: 'contain',
  center: 'auto',
  stretch: '100% 100%',
}

export class ImageView extends WebView implements ImageViewSpec, ImageViewTarget {
  #image: ImageSpec | ImageLoaderSpec | undefined
  #resizeMode: ResizeMode | undefined
  #recyclingKey: string | undefined
  #displayed: WebImage | undefined
  decodeSize?: ImageDecodeSize

  override get hostClassName(): string {
    return 'rn rn-image'
  }

  get currentImage(): ImageSpec | ImageLoaderSpec | undefined {
    return this.#image
  }

  get image(): ImageSpec | ImageLoaderSpec | undefined {
    return this.#image
  }

  set image(value: ImageSpec | ImageLoaderSpec | undefined) {
    this.update(value, this.#recyclingKey)
  }

  /**
   * Applies the image and recycling key together, like the native view's update after props:
   * a new image or a changed key clears what is shown until the next image is ready.
   */
  update(image: ImageSpec | ImageLoaderSpec | undefined, recyclingKey: string | undefined): void {
    const keyChanged = recyclingKey !== this.#recyclingKey
    const imageChanged = image !== this.#image
    if (keyChanged === false && imageChanged === false) return
    if (image !== undefined && image instanceof WebImage === false && image instanceof ImageLoader === false) {
      throw new TypeError('Expected an image or image loader created on the web.')
    }
    const previous = this.#image
    if (imageChanged && previous instanceof ImageLoader) previous.dropImage(this)
    this.#image = image
    this.#recyclingKey = recyclingKey
    this.display(undefined)
    if (image instanceof WebImage) this.display(image)
    else if (image instanceof ImageLoader) image.requestImage(this)
  }

  display(image: WebImage | undefined): void {
    this.#displayed = image
    if (image === undefined) {
      this.#show('')
      return
    }
    const url = image.knownURL
    if (url !== undefined) {
      this.#show(`url(${JSON.stringify(url)})`)
      return
    }
    image.displayURL().then((resolved) => {
      if (this.#displayed === image) this.#show(`url(${JSON.stringify(resolved)})`)
    }, (error: unknown) => console.error(error))
  }

  /** Shows the image as the background, and as the mask a tint paints through. */
  #show(image: string): void {
    const style = this.element.style
    style.backgroundImage = image
    if (image === '') style.removeProperty('--rn-image')
    else style.setProperty('--rn-image', image)
  }

  get resizeMode(): ResizeMode | undefined {
    return this.#resizeMode
  }

  set resizeMode(value: ResizeMode | undefined) {
    this.#resizeMode = value
    const style = this.element.style
    style.backgroundSize = value === undefined ? '' : backgroundSizes[value]
    if (value === undefined) style.removeProperty('--rn-image-size')
    else style.setProperty('--rn-image-size', backgroundSizes[value])
  }

  setTintColor(color?: number): void {
    const element = this.element
    if (color === undefined) {
      element.removeAttribute('data-rn-tinted')
      element.style.removeProperty('--rn-tint')
      return
    }
    validateColor(color)
    element.setAttribute('data-rn-tinted', '')
    element.style.setProperty('--rn-tint', colorToCss(color))
  }

  get recyclingKey(): string | undefined {
    return this.#recyclingKey
  }

  set recyclingKey(value: string | undefined) {
    this.update(this.#image, value)
  }

  setDropShadows(shadows: DropShadowOptions[]): void {
    for (const shadow of shadows) validateColor(shadow.color)
    this.element.style.filter = shadows.length === 0 ? '' : dropShadowCss(shadows)
  }
}
