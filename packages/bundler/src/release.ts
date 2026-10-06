import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { hermescPath } from 'react-nitro-hermes'
import { bundle } from './bundle'
import type { NativeFramework } from './bundle'

/** Compile with the exact Hermes version embedded by react-nitro-hermes. */
export async function bundleRelease(entry: string, output: string, nativeFramework?: NativeFramework): Promise<void> {
  await mkdir(dirname(output), { recursive: true })
  // Same filesystem as output, so publication is an atomic rename.
  const temporary = await mkdtemp(join(dirname(output), '.hermes-'))
  try {
    const source = join(temporary, 'bundle.js')
    const bytecode = join(temporary, 'bundle.hbc')
    await bundle(entry, source, 'release', nativeFramework)
    const result = spawnSync(hermescPath, ['-O', '-g0', '-emit-binary', '-out', bytecode, source], { encoding: 'utf8' })
    if (result.error || result.status !== 0) {
      throw new Error(`hermesc failed. Build the pinned compiler with bun run --cwd packages/react-nitro-hermes build.\n${result.error?.message ?? result.stderr}`)
    }
    await rename(bytecode, output)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}
