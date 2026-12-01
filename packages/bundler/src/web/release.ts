import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'rolldown'
import type { BundleMode } from '../bundle'
import type { WebAssetFile } from './assets'
import { webPage } from './html'
import { webBuildOptions } from './options'

const marker = '.react-nitro-web'

/**
 * Builds a production web app into {@linkcode directory}: minified ESM chunks with hashed names, assets, and an
 * `index.html` that preloads the entry's static imports. Replaces the output of a previous web build there.
 */
export async function bundleWeb(entry: string, directory: string, options: { title: string; mode?: BundleMode; sourcemap?: boolean }) {
  const mode = options.mode ?? 'production'
  if (existsSync(directory)) {
    const entries = await readdir(directory)
    if (entries.length > 0 && entries.includes(marker) === false) {
      throw new Error(`${directory} is not empty and was not created by a React Nitro web build. Choose an empty output directory.`)
    }
    await rm(directory, { recursive: true, force: true })
  }
  await mkdir(directory, { recursive: true })
  const files = new Map<string, WebAssetFile>()
  const result = await build({
    ...webBuildOptions(entry, mode, files, true),
    write: true,
    output: {
      dir: directory,
      format: 'esm',
      entryFileNames: '[name]-[hash].js',
      chunkFileNames: 'chunks/[name]-[hash].js',
      minify: mode === 'production',
      sourcemap: options.sourcemap ?? false,
    },
  })
  const chunk = result.output.find((output) => output.type === 'chunk' && output.isEntry)
  if (chunk === undefined || chunk.type !== 'chunk') throw new Error('The web build has no entry chunk.')
  const html = webPage({ title: options.title, module: `./${chunk.fileName}`, preloads: chunk.imports.map((file) => `./${file}`) })
  await writeFile(join(directory, 'index.html'), html)
  await writeFile(join(directory, marker), '')
  return { entry: chunk.fileName, files: result.output.map((output) => output.fileName) }
}
