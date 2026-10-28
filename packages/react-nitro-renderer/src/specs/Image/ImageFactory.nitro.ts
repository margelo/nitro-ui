import { iOS, type HybridObject } from 'nitro-core'
import type { Image } from './Image.nitro'

export * from '#nitro/ImageFactory'

/**
 * Represents a Color in an {@linkcode Image}.
 * - {@linkcode r}: The Red channel, ranging from 0.0 to 1.0.
 * - {@linkcode g}: The Green channel, ranging from 0.0 to 1.0.
 * - {@linkcode b}: The Blue channel, ranging from 0.0 to 1.0.
 * - {@linkcode a}: The Alpha channel, ranging from 0.0 to 1.0.
 * If the {@linkcode Image} has no alpha channel, this value is ignored.
 */
export interface Color {
  r: number
  g: number
  b: number
  a?: number
}

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImageFactory'
  },
})
export declare class ImageFactory extends HybridObject {
  /**
   * Synchronously creates a new blank {@linkcode Image} of the given size.
   * @param width The width of the new Image
   * @param height The height of the new Image
   * @param enableAlpha Whether to add an alpha channel for transparency
   * @param fill If set, fill the whole image with the given color
   */
  static createBlankImage(
    width: number,
    height: number,
    enableAlpha: boolean,
    fill?: Color,
  ): Image
  /**
   * Asynchronously creates a new blank {@linkcode Image} of the given size.
   * @param width The width of the new Image
   * @param height The height of the new Image
   * @param enableAlpha Whether to add an alpha channel for transparency
   * @param fill If set, fill the whole image with the given color
   */
  static createBlankImageAsync(
    width: number,
    height: number,
    enableAlpha: boolean,
    fill?: Color,
  ): Promise<Image>

  /**
   * Synchronously loads an {@linkcode Image} from the given {@linkcode filePath}.
   * @param filePath The filesystem path of the {@linkcode Image}, including its file extension. This is not a URL, so don't pass a `file://` prefix.
   * @throws If the {@linkcode filePath} is invalid.
   * @throws If the data at the given {@linkcode filePath} cannot be parsed as an {@linkcode Image}.
   */
  static loadFromFile(filePath: string): Image
  /**
   * Asynchronously loads an {@linkcode Image} from the given {@linkcode filePath}.
   * @param filePath The filesystem path of the {@linkcode Image}, including its file extension. This is not a URL, so don't pass a `file://` prefix.
   * @throws If the {@linkcode filePath} is invalid.
   * @throws If the data at the given {@linkcode filePath} cannot be parsed as an {@linkcode Image}.
   */
  static loadFromFileAsync(filePath: string): Promise<Image>

  /**
   * Synchronously loads an {@linkcode Image} from the given resource-/system-name.
   * @param name The resource-/system-name of the image to load.
   * @throws If no {@linkcode Image} exists under the given {@linkcode name}.
   * @throws If the file under the given {@linkcode name} cannot be parsed as an {@linkcode Image}.
   */
  static loadFromResources(name: string): Image
  /**
   * Asynchronously loads an {@linkcode Image} from the given resource-/system-name.
   * @param name The resource-/system-name of the image to load.
   * @throws If no {@linkcode Image} exists under the given {@linkcode name}.
   * @throws If the file under the given {@linkcode name} cannot be parsed as an {@linkcode Image}.
   */
  static loadFromResourcesAsync(name: string): Promise<Image>

  /**
   * Synchronously loads an {@linkcode Image} from the given symbol name.
   * This is iOS only!
   * @param symbolName The symbol name of the image to load. On iOS, this is the SF Symbols Name.
   * @throws If no {@linkcode Image} symbol exists under the given {@linkcode symbolName}.
   * @platform iOS 13
   */
  static loadFromSymbol(symbolName: string): Image
}
