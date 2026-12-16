import { ImageLoader } from 'nitro-ui-renderer/hybrids'
import assetName from 'nitro:asset-name'
import imageSize from 'nitro:image-size'

const load = async () => ({ resourceName: assetName })
const image = new ImageLoader(load, imageSize)

export default image
