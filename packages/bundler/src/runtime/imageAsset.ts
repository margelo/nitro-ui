import { ImageLoader } from 'nitro-ui-renderer/hybrids'
import assetName from 'nitro:asset-name'

const load = async () => ({ resourceName: assetName })
const image = new ImageLoader(load)
Object.defineProperty(image, 'resourceName', { value: assetName })

export default image
