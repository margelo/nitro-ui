import type { Image } from './Image'

/**
 * A bundled image imported from a file and displayed by {@linkcode Image}.
 * SVG imports produce these references without loading a native image until a view needs it.
 */
export interface ImageAsset {
  /** The generated name used to find this image in the app's resources. */
  readonly assetName: string
}
