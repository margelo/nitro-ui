import { DevBundles } from 'react-nitro-dev'
import { ImageFactory, ImageLoader } from 'react-nitro-renderer/hybrids'
import assetName from 'nitro:asset-name'

const load = async () => {
  const url = `${DevBundles.getServerURL()}/assets/${assetName}`
  const response = await fetch(url)
  if (response.ok === false) {
    const message = await response.text()
    throw new Error(`${url} returned HTTP ${response.status}: ${message}`)
  }
  const data = await response.arrayBuffer()
  return ImageFactory.loadFromEncodedImageDataAsync(data)
}
const image = new ImageLoader(load, true)

export default image
