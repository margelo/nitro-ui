import { cp, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { prepareNitroCore } from '../packages/react-nitro-cli/src/prepareNitroCore'
import { packageDirectory } from '../packages/react-nitro-cli/src/packageDirectory'
import { prepareAndroid } from '../packages/react-nitro-cli/src/prepareAndroid'

const nitroCore = resolve(import.meta.dir, '../packages/nitro-core')
const root = resolve(import.meta.dir, '..')
const source = packageDirectory('nitro-core', root)
await prepareNitroCore({ directory: nitroCore, source: source, manifest: undefined })
const assets = resolve(import.meta.dir, '../packages/react-nitro-cli/native/nitro-core')
await mkdir(assets, { recursive: true })
const manifest = resolve(nitroCore, 'Package.swift')
const destination = resolve(assets, 'Package.swift')
await cp(manifest, destination)
const example = resolve(root, 'apps/React Nitro Example')
const cli = resolve(root, 'packages/react-nitro-cli')
await prepareAndroid(example, cli, [])
