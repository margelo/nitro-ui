import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'rolldown'

interface SvgAsset {
  name: string
  data: Buffer
}

/** Turns SVG imports into shared image loaders and writes their generated asset catalog. */
export function svgAssets(entry: string, assetCatalog?: string): Plugin {
  const assets = new Map<string, SvgAsset>()
  const prefix = '\0nitro-svg:'
  const namePrefix = '\0nitro-svg-name:'
  const nameModule = 'nitro:asset-name'
  const templateUrl = new URL('./runtime/svgAsset.ts', import.meta.url)
  const templatePath = fileURLToPath(templateUrl)
  const entryPath = resolve(entry)
  let template: Promise<string> | undefined

  return {
    name: 'svg-assets',
    resolveId(source, importer) {
      if (source.startsWith(prefix) || source.startsWith(namePrefix)) return source
      if (importer !== undefined && assets.has(importer)) {
        if (source === nameModule) {
          const name = importer.slice(prefix.length)
          return `${namePrefix}${name}`
        }
        const importerPath = source.startsWith('.') ? templatePath : entryPath
        return this.resolve(source, importerPath)
      }
      return null
    },
    async load(id) {
      if (id.startsWith(namePrefix)) {
        const name = id.slice(namePrefix.length)
        const serializedName = JSON.stringify(name)
        const code = `
export default ${serializedName};
`.trim()
        return { code: code, moduleSideEffects: false }
      }
      if (assets.has(id)) {
        this.addWatchFile(templatePath)
        if (template === undefined) template = readFile(templatePath, 'utf8')
        const code = await template
        return { code: code, moduleType: 'ts', moduleSideEffects: false }
      }
      if (id.endsWith('.svg') === false) return null

      const data = await readFile(id)
      const hash = createHash('sha256')
      hash.update(data)
      const digest = hash.digest('hex')
      const name = `nitro_svg_${digest}`
      const moduleId = `${prefix}${name}`
      assets.set(moduleId, { name: name, data: data })

      const serializedModuleId = JSON.stringify(moduleId)
      const code = `
export { default } from ${serializedModuleId};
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
