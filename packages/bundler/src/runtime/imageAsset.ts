import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import assetFile from 'nitro:asset-file'
import assetName from 'nitro:asset-name'

declare const __nitroUIBundlePath: string | undefined

// Read while the bundle that carries this image is evaluating, before a later file can replace the global.
const bundlePath = typeof __nitroUIBundlePath === 'string' ? __nitroUIBundlePath : undefined

/** The directory of a bundle file, if its path names one. iOS and Android paths separate directories with `/`. */
function directoryOf(path: string | undefined): string | undefined {
  const end = path?.lastIndexOf('/') ?? -1
  return end === -1 ? undefined : path?.slice(0, end)
}

const bundleDirectory = directoryOf(bundlePath)

const load = async () => {
  // SVGs, and JavaScript that didn't start from a file in a directory, load from native resources only.
  if (assetFile === '' || bundleDirectory === undefined) return { resourceName: assetName }
  // Names hash the image's contents, so a copy in the app build is never stale.
  if (ImageFactory.hasResource(assetName)) return { resourceName: assetName }
  // A downloaded bundle carries the images the app build didn't package in `assets` next to itself.
  return ImageFactory.loadFromFileAsync(`${bundleDirectory}/assets/${assetFile}`)
}
const image = new ImageLoader(load)

export default image
