import { ImageLoader } from 'react-nitro-renderer/hybrids'
import assetName from 'nitro:asset-name'

const load = async () => ({ resourceName: assetName })
const image = new ImageLoader(load)

export default image
