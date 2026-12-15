import { resolve } from 'node:path'
import type { BundlerPluginFactory } from '../../../src/bundle'

const entryChunkPlugin: BundlerPluginFactory = ({ root }) => ({
  name: 'entry-chunk-plugin',
  buildStart() {
    this.emitFile({ type: 'chunk', id: resolve(root, 'pluginEntry.ts'), fileName: 'plugin.js' })
  },
})

export default entryChunkPlugin
