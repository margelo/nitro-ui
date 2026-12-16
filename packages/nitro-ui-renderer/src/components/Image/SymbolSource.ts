import type { SFSymbol } from 'sf-symbols-typescript'
import type { Image } from '../../specs/Image/Image.nitro'
import { ImageFactory, type SymbolScale, type SymbolWeight } from '../../specs/Image/ImageFactory.nitro'

export type { SymbolScale, SymbolWeight }

/** An SF Symbol drawn by the system. iOS only. */
export interface SFSymbolSource {
  /** The SF Symbol's name, for example `'star.fill'`. */
  sfSymbol: SFSymbol
  /**
   * The stroke weight. Match it to the weight of the text beside the symbol.
   * @default 'regular'
   */
  weight?: SymbolWeight
  /**
   * The size relative to the text the symbol is set beside. Visible with `resizeMode="center"`,
   * which draws the symbol at its natural size.
   * @default 'medium'
   */
  scale?: SymbolScale
}

/** A Material Symbol. Android only and not supported yet: passing one throws. */
export interface MaterialSymbolSource {
  /** The Material Symbol's name, for example `'star'`. */
  materialSymbol: string
}

/**
 * A system symbol shown as an image. Use `Platform.select` from `nitro-ui-core`
 * to pass an SF Symbol on iOS and another source on Android.
 */
export type SymbolSource = SFSymbolSource | MaterialSymbolSource

// Symbols are small and an app uses a bounded set, so every one stays loaded for the app's lifetime.
const sfSymbolImages = new Map<string, Image>()

function sfSymbolKey(source: SFSymbolSource): string {
  return `${source.sfSymbol}:${source.weight ?? ''}:${source.scale ?? ''}`
}

/** Whether two sources draw the same symbol, so the view can keep its image. */
export function isSameSymbol(source: SymbolSource, other: SymbolSource): boolean {
  if ('sfSymbol' in source) {
    return 'sfSymbol' in other && sfSymbolKey(source) === sfSymbolKey(other)
  }
  return 'materialSymbol' in other && source.materialSymbol === other.materialSymbol
}

/**
 * Returns the native image for a symbol. Equal sources share one image, so
 * re-rendering with a new object for the same symbol keeps the view's image.
 * @throws On Android for an SF Symbol, and on both platforms for a Material Symbol.
 */
export function loadSymbolImage(source: SymbolSource): Image {
  if ('materialSymbol' in source) {
    throw new Error(`Material Symbols are not supported yet, so "${source.materialSymbol}" can't be shown. Pass an image or an ImageLoader instead.`)
  }
  const key = sfSymbolKey(source)
  const cached = sfSymbolImages.get(key)
  if (cached !== undefined) return cached
  const options = { weight: source.weight, scale: source.scale }
  const image = ImageFactory.loadFromSymbol(source.sfSymbol, options)
  sfSymbolImages.set(key, image)
  return image
}
