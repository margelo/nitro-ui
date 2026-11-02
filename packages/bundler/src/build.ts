import { parseArgs } from 'node:util'
import { bundle } from './bundle'
import { bundleRelease } from './release'

const args = process.argv.slice(2)
const { positionals, values } = parseArgs({
  args: args,
  allowPositionals: true,
  options: {
    release: { type: 'boolean' },
    'asset-catalog': { type: 'string' },
  },
})
const [entry, file] = positionals
if (entry === undefined || file === undefined || positionals.length !== 2) {
  throw new Error('Usage: bun build.ts <entry> <file> [--release] [--asset-catalog <directory>]')
}

const assetCatalog = values['asset-catalog']
if (values.release === true) {
  await bundleRelease(entry, file, assetCatalog)
} else {
  await bundle(entry, file, { assetCatalog: assetCatalog })
}
