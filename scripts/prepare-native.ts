import { cp, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { prepareNitroCore } from '../packages/react-nitro-cli/src/prepareNitroCore'

const nitroCore = resolve(import.meta.dir, '../packages/nitro-core')
await prepareNitroCore(nitroCore)
const assets = resolve(import.meta.dir, '../packages/react-nitro-cli/native/nitro-core')
await mkdir(assets, { recursive: true })
const manifest = resolve(nitroCore, 'Package.swift')
const destination = resolve(assets, 'Package.swift')
await cp(manifest, destination)
