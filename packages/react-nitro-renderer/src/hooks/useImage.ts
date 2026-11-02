import { useMemo } from 'react'
import type { ImageAsset } from '../components/Image/ImageAsset'
import { ImageFactory } from '../specs/Image/ImageFactory.nitro'
import { ImageLoader } from '../specs/Image/ImageLoader.nitro'

/**
 * Creates an {@linkcode ImageLoader} for a bundled {@linkcode ImageAsset}.
 * The loader retains its identity while the asset name is unchanged.
 * Use one hook call per image view; the view requests the image when visible.
 */
export function useImage(asset: ImageAsset): ImageLoader {
  const name = asset.assetName
  return useMemo(() => {
    const load = () => ImageFactory.loadFromResourcesAsync(name)
    return new ImageLoader(load, true)
  }, [name])
}
