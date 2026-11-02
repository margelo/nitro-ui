import { ImageFactory, ImageLoader } from 'react-nitro-renderer/hybrids'
import assetName from 'nitro:asset-name'

const load = () => ImageFactory.loadFromResourcesAsync(assetName)
const image = new ImageLoader(load, true)

export default image
