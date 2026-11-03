import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import type { ImageAsset, ImageScale, ImageVariant } from './ImageAsset'

export function isImageAsset(path: string): boolean {
  const extension = extname(path)
  const format = extension.toLowerCase()
  return format === '.svg' || format === '.png' || format === '.jpg' || format === '.jpeg'
}

export async function readImageAsset(path: string, watch: (path: string) => void): Promise<ImageAsset> {
  const extension = extname(path)
  const format = extension.toLowerCase()
  const hash = createHash('sha256')
  if (format === '.svg') {
    watch(path)
    const data = await readFile(path)
    hash.update('svg')
    hash.update(data)
    const digest = hash.digest('hex')
    return { kind: 'vector', name: `nitro_image_${digest}`, data: data }
  }

  const directory = dirname(path)
  const filename = basename(path, extension)
  const stem = filename.replace(/@[123]x$/, '')
  const files = await readdir(directory)
  const scales: readonly ImageScale[] = [1, 2, 3]
  const variants: ImageVariant[] = []
  for (const scale of scales) {
    const scaledName = `${stem}@${scale}x${extension}`
    const baseName = `${stem}${extension}`
    const matches = files.filter(file => file === scaledName || (scale === 1 && file === baseName))
    if (matches.length > 1) throw new Error(`Both ${baseName} and ${scaledName} specify the 1x image. Keep one.`)
    for (const file of matches) {
      const variantPath = join(directory, file)
      watch(variantPath)
      const data = await readFile(variantPath)
      variants.push({ scale: scale, data: data })
    }
  }
  const bitmapFormat = format === '.png' ? 'png' : 'jpg'
  hash.update(bitmapFormat)
  for (const variant of variants) {
    hash.update(`${variant.scale}:${variant.data.length}:`)
    hash.update(variant.data)
  }
  const digest = hash.digest('hex')
  return { kind: 'bitmap', name: `nitro_image_${digest}`, format: bitmapFormat, variants: variants }
}
