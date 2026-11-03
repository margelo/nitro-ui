import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'rolldown'
import type { ImageAsset } from './ImageAsset'
import { isImageAsset, readImageAsset } from './readImageAsset'
import { writeAndroidImageAssets, writeImageCatalog } from './writeImageAssets'

/** Turns image imports into shared native resource loaders. */
export function imageAssets(entry: string, options: { assetCatalog?: string; androidAssetsDirectory?: string }): Plugin {
  const { assetCatalog, androidAssetsDirectory } = options
  if (assetCatalog !== undefined && androidAssetsDirectory !== undefined) {
    throw new Error('Select one native asset output: --asset-catalog or --android-assets-dir.')
  }
  const assets = new Map<string, ImageAsset>()
  const prefix = '\0nitro-image:'
  const namePrefix = '\0nitro-image-name:'
  const nameModule = 'nitro:asset-name'
  const templateUrl = new URL('./runtime/imageAsset.ts', import.meta.url)
  const templatePath = fileURLToPath(templateUrl)
  const entryPath = resolve(entry)
  let template: Promise<string> | undefined

  return {
    name: 'image-assets',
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
      if (isImageAsset(id) === false) return null

      const asset = await readImageAsset(id, path => this.addWatchFile(path))
      const moduleId = `${prefix}${asset.name}`
      assets.set(moduleId, asset)

      const serializedModuleId = JSON.stringify(moduleId)
      const code = `
export { default } from ${serializedModuleId};
`.trim()
      return { code: code, moduleSideEffects: false }
    },
    async generateBundle(_options, bundle) {
      const includedAssets = new Map<string, ImageAsset>()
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

      if (androidAssetsDirectory !== undefined) {
        const images = includedAssets.values()
        await writeAndroidImageAssets(androidAssetsDirectory, images)
        return
      }

      if (assetCatalog === undefined) {
        if (includedAssets.size > 0) {
          this.error('Image imports require --asset-catalog or --android-assets-dir. Rebuild the app to package its image assets.')
        }
        return
      }

      const images = includedAssets.values()
      await writeImageCatalog(assetCatalog, images)
    },
  }
}
