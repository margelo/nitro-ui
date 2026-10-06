import { bundle } from './bundle'
import { bundleRelease } from './release'

const [entry, output, ...flags] = process.argv.slice(2)
if (!entry || !output || flags.some(flag => flag !== '--release')) {
  throw new Error('Usage: bun build.ts <entry> <output> [--release]')
}
if (flags.includes('--release')) {
  await bundleRelease(entry, output)
} else {
  await bundle(entry, output)
}
