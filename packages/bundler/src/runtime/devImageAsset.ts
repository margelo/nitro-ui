import { DevBundles } from 'nitro-ui-dev'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import assetName from 'nitro:asset-name'
import imageSize from 'nitro:image-size'

const load = async () => {
  // Names hash the image's contents, so a copy in the app build is never stale.
  if (ImageFactory.hasResource(assetName)) return { resourceName: assetName }
  const url =`${DevBundles.getServerURL()}/assets/${assetName}`
  const response = await fetch(url)
  if (response.ok === false) {
    const message = await response.text()
    throw new Error(`${url} returned HTTP ${response.status}: ${message}`)
  }
  return response.arrayBuffer()
}
const image = new ImageLoader(load, imageSize)

export default image
