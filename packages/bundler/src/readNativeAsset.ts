import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import type { NativeAsset } from './NativeAsset'
import { isImageAsset, readImageAsset } from './readImageAsset'

/** Whether the file is an image or font that bundles package as a native asset. */
export function isNativeAsset(path: string): boolean {
  const format = extname(path).slice(1).toLowerCase()

  return format === 'ttf' || format === 'otf' || isImageAsset(path)
}

/**
 * Reads an image with its 1x, 2x and 3x files, or a font, and names it after its contents.
 * Returns undefined for other files.
 * @param watch Called with each file that the asset reads.
 */
export async function readNativeAsset(path: string, watch: (path: string) => void): Promise<NativeAsset | undefined> {
  const format = extname(path).slice(1).toLowerCase()

  if (format === 'ttf' || format === 'otf') {
    watch(path)
    const data = await readFile(path)

    const hash = createHash('sha256')
    hash.update(format)
    hash.update(data)
    const digest = hash.digest('hex')

    return { kind: 'font', name: `nitro_font_${digest}`, format: format, data: data }
  }

  if (isImageAsset(path)) {
    return readImageAsset(path, watch)
  }

  return undefined
}
