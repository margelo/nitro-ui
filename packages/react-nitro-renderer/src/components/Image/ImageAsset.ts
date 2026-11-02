import type { useImage } from '../../hooks/useImage'

/**
 * A bundled image imported from a file and resolved by {@linkcode useImage}.
 * SVG imports produce these references without loading a native image until a view needs it.
 */
export interface ImageAsset {
  /** The generated name used to find this image in the app's resources. */
  readonly assetName: string
}
