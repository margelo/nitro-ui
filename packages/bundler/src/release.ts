import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { spawn } from 'bun'
import { hermescPath } from 'react-nitro-hermes'
import { bundle } from './bundle'
import type { BundlePlatform } from './inlinePlatform'

/**
 * Bundles production JavaScript and compiles it to Hermes bytecode with the
 * compiler built from the pinned Hermes sources. `file` is only replaced
 * once compilation succeeds.
 */
export async function bundleRelease(entry: string, file: string, assetCatalog?: string, androidAssetsDirectory?: string, platform?: BundlePlatform) {
  if (!existsSync(hermescPath)) {
    throw new Error(`${hermescPath} does not exist. Reinstall react-nitro-hermes to restore the matching compiler`)
  }

  await mkdir(dirname(file), { recursive: true })
  // A sibling directory keeps the final rename on the same file system.
  const directory = await mkdtemp(join(dirname(file), '.bundle-'))
  try {
    const source = join(directory, 'main.js')
    const bytecode = join(directory, 'main.hbc')
    await bundle(entry, source, { mode: 'production', assetCatalog: assetCatalog, androidAssetsDirectory: androidAssetsDirectory, platform: platform })

    // Match the language features JSRuntime enables for source.
    const hermesc = spawn(
      [hermescPath, '-O', '-g0', '-emit-binary', '-Xes6-block-scoping', '-Xasync-generators', '-out', bytecode, source],
      { stdout: 'inherit', stderr: 'inherit' },
    )
    const code = await hermesc.exited
    if (code !== 0) throw new Error(`hermesc exited with status ${code}`)

    await rename(bytecode, file)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
