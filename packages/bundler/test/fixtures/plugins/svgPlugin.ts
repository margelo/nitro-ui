import type { BundlerPluginFactory } from '../../../src/bundle'

// Loads .svg files, which NitroUI's own asset plugin also loads.
const svgPlugin: BundlerPluginFactory = () => ({
  name: 'svg-plugin',
  load(id) {
    if (!id.endsWith('.svg')) return null
    return { code: `export default 'svg-from-app-plugin'`, moduleType: 'js' }
  },
})

export default svgPlugin
