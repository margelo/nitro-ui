import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import type { Plugin } from 'rolldown'
import { isImageAsset, readImageAsset } from '../readImageAsset'

/** A file served next to the web bundle. */
export interface WebAssetFile {
  fileName: string
  contentType: string
  data: Buffer
}

const contentTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
}

function digest(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex').slice(0, 16)
}

/**
 * Turns image and font imports into URL-backed modules. Images become `ImageLoader`s that load the file for the
 * screen's pixel density, and fonts register a `FontFace`. The files are collected in {@linkcode files} for the
 * dev server, and emitted next to the bundle when {@linkcode emit} is set.
 */
export function webAssets(options: { files: Map<string, WebAssetFile>; emit: boolean }): Plugin {
  const { files, emit } = options
  function add(extension: string, data: Buffer, suffix = ''): string {
    const fileName = `assets/${digest(data)}${suffix}.${extension}`
    files.set(fileName, { fileName: fileName, contentType: contentTypes[extension] ?? 'application/octet-stream', data: data })
    return fileName
  }
  return {
    name: 'react-nitro-web-assets',
    async load(id) {
      const extension = extname(id).slice(1).toLowerCase()
      if (extension === 'ttf' || extension === 'otf') {
        this.addWatchFile(id)
        const data = await readFile(id)
        const fileName = add(extension, data)
        const name = `nitro_font_${digest(data)}`
        const code = `import { Fonts } from 'react-nitro-renderer/web'
const name = ${JSON.stringify(name)}
Fonts.registerFontURL(name, new URL(${JSON.stringify(fileName)}, document.baseURI).href)
export default name
`
        return { code: code, moduleType: 'js' }
      }
      if (isImageAsset(id) === false) return null
      const asset = await readImageAsset(id, (path) => this.addWatchFile(path))
      let variants: [number, string][]
      if (asset.kind === 'vector') {
        variants = [[1, add('svg', asset.data)]]
      } else {
        variants = asset.variants.map((variant): [number, string] => [variant.scale, add(asset.format, variant.data, `@${variant.scale}x`)])
      }
      const code = `import { ImageLoader } from 'react-nitro-renderer/hybrids'
const variants = ${JSON.stringify(variants)}
const scale = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1
const chosen = variants.find(([variantScale]) => variantScale >= scale) ?? variants[variants.length - 1]
const url = new URL(chosen[1], document.baseURI).href
export default new ImageLoader(async () => ({ resourceName: url }))
`
      return { code: code, moduleType: 'js', moduleSideEffects: false }
    },
    generateBundle() {
      if (emit === false) return
      for (const file of files.values()) {
        this.emitFile({ type: 'asset', fileName: file.fileName, source: file.data })
      }
    },
  }
}
