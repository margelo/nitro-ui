import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { buildCompilers } from '../packages/nitro-hermes/scripts/build-shermes'

const source = resolve(import.meta.dir, '../packages/nitro-hermes/hermes')
const build = resolve(process.argv[2])
const dest = resolve(process.argv[3])
await mkdir(dest, { recursive: true })
await buildCompilers(source, build, dest)
console.log('buildCompilers done')
