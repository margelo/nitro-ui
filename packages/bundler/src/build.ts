import { bundle } from './bundle'
import { bundleRelease } from './release'

const [entry, file, flag] = process.argv.slice(2)
if (entry === undefined || file === undefined || (flag !== undefined && flag !== '--release')) {
  throw new Error('Usage: bun build.ts <entry> <file> [--release]')
}

if (flag === '--release') {
  await bundleRelease(entry, file)
} else {
  await bundle(entry, file)
}
