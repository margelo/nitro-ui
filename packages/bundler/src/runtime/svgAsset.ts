import { ImageFactory, ImageLoader } from 'react-nitro-renderer/hybrids'
// svgAssets serves this template under a virtual module ID for each SVG.
// It resolves this import from that ID to an in-memory module exporting
// the SVG's generated asset-catalog name (nitro_svg_<hash>).
import assetName from 'nitro:asset-name'

const load = () => ImageFactory.loadFromResourcesAsync(assetName)
const image = new ImageLoader(load, true)

export default image
