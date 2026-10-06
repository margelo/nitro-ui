import { bundle } from './bundle'
import { bundleRelease } from './release'
import { readFile } from 'node:fs/promises'
import { frameworkManifest, validateFramework } from './framework'
import type { NativeFramework } from './bundle'

const [entry, output, ...flags] = process.argv.slice(2)
if (!entry || !output || flags.some(flag => flag !== '--release' && flag !== '--native-framework')) {
  throw new Error('Usage: bun build.ts <entry> <output> [--release] [--native-framework]')
}
if (flags.includes('--native-framework') && !flags.includes('--release')) throw new Error('Native framework requires --release')
if (flags.includes('--release')) {
  const framework: NativeFramework | undefined = flags.includes('--native-framework')
    ? JSON.parse(await readFile(frameworkManifest, 'utf8'))
    : undefined
  if (framework) await validateFramework(framework.id)
  await bundleRelease(entry, output, framework)
} else {
  await bundle(entry, output)
}
