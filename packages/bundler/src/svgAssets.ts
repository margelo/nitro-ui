import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'rolldown'

interface SvgAsset {
  name: string
  data: Buffer
}

/** Turns SVG imports into image references and writes their generated asset catalog. */
export function svgAssets(assetCatalog?: string): Plugin {
  const assets = new Map<string, SvgAsset>()

  return {
    name: 'svg-assets',
    async load(id) {
      if (id.endsWith('.svg') === false) return null

      const data = await readFile(id)
      const hash = createHash('sha256')
      hash.update(data)
      const digest = hash.digest('hex')
      const name = `nitro_svg_${digest}`
      assets.set(id, { name: name, data: data })

      const serializedName = JSON.stringify(name)
      const code = `
export default { assetName: ${serializedName} };
`.trim()
      return { code: code, moduleSideEffects: false }
    },
    async generateBundle(_options, bundle) {
      const includedAssets = new Map<string, SvgAsset>()
      const outputs = Object.values(bundle)
      for (const output of outputs) {
        if (output.type !== 'chunk') continue
        const modules = Object.entries(output.modules)
        for (const [id, module] of modules) {
          if (module.renderedLength === 0) continue
          const asset = assets.get(id)
          if (asset !== undefined) includedAssets.set(asset.name, asset)
        }
      }

      if (assetCatalog === undefined) {
        if (includedAssets.size > 0) {
          this.error('SVG imports require --asset-catalog <directory>. Rebuild the app to package its image assets.')
        }
        return
      }

      await rm(assetCatalog, { recursive: true, force: true })
      await mkdir(assetCatalog, { recursive: true })
      const catalogInfo = JSON.stringify({ info: { author: 'xcode', version: 1 } })
      const catalogInfoPath = join(assetCatalog, 'Contents.json')
      await writeFile(catalogInfoPath, catalogInfo)

      for (const asset of includedAssets.values()) {
        const directory = join(assetCatalog, `${asset.name}.imageset`)
        await mkdir(directory)
        const imagePath = join(directory, 'image.svg')
        await writeFile(imagePath, asset.data)
        const imageInfo = JSON.stringify({
          images: [{ filename: 'image.svg', idiom: 'universal' }],
          info: { author: 'xcode', version: 1 },
          properties: { 'preserves-vector-representation': true },
        })
        const imageInfoPath = join(directory, 'Contents.json')
        await writeFile(imageInfoPath, imageInfo)
      }
    },
  }
}
