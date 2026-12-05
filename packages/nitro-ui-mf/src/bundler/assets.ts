import { readNativeAsset, type NativeAsset } from 'nitro-ui-bundler/assets'
import type { Plugin } from 'rolldown'
import { runtimeModulePath } from './shared'

type FontAsset = Extract<NativeAsset, { kind: 'font' }>
type BitmapAsset = Extract<NativeAsset, { kind: 'bitmap' }>

interface AssetModule {
  code: string
  moduleSideEffects: boolean
}

const decodePath = JSON.stringify(runtimeModulePath('inlineAsset'))

/** Registers the font when the module runs, so `Text` can use it right away. */
function fontModule(asset: FontAsset): AssetModule {
  const name = JSON.stringify(asset.name)
  const data = JSON.stringify(asset.data.toString('base64'))

  const lines = [
    `import { Fonts } from "nitro-ui-renderer/hybrids"`,
    `import { decodeInlineAsset } from ${decodePath}`,
    `Fonts.registerFont(${name}, decodeInlineAsset(${data}))`,
    `export default ${name}`,
  ]

  return { code: `${lines.join('\n')}\n`, moduleSideEffects: true }
}

/** Loads the image from the remote's bundle. */
function imageModule(asset: BitmapAsset, path: string): AssetModule {
  // Like images from the dev server, the image loads at scale 1, so its smallest file shows at the right size.
  const [variant] = asset.variants
  if (variant === undefined) {
    throw new Error(`nitro-ui-mf found no files for the image ${path}.`)
  }

  const data = JSON.stringify(variant.data.toString('base64'))
  const lines = [
    `import { ImageLoader } from "nitro-ui-renderer/hybrids"`,
    `import { decodeInlineAsset } from ${decodePath}`,
    `const data = ${data}`,
    `export default new ImageLoader(async () => decodeInlineAsset(data))`,
  ]

  return { code: `${lines.join('\n')}\n`, moduleSideEffects: false }
}

/**
 * Embeds the images and fonts that a remote imports in its bundle, because the host's app build doesn't include them.
 * They download, cache and verify along with the remote's code.
 */
export function inlineAssets(): Plugin {
  return {
    name: 'nitro-ui-mf-assets',

    load: {
      // Runs before nitro-ui-bundler's native assets, which would package them in the app build instead.
      order: 'pre',
      filter: { id: /\.(png|jpe?g|webp|svg|ttf|otf)$/i },
      async handler(id) {
        const asset = await readNativeAsset(id, (path) => this.addWatchFile(path))
        if (asset === undefined) {
          return null
        }

        // Neither platform decodes SVG data at runtime. App builds convert SVGs to native resources instead.
        if (asset.kind === 'vector') {
          this.error(`Remotes can't include SVG images yet, but the remote imports ${id}. Use a PNG, JPEG or WebP image. See https://github.com/margelo/nitro-ui/issues/985.`)
        }

        let module: AssetModule
        if (asset.kind === 'font') {
          module = fontModule(asset)
        } else {
          module = imageModule(asset, id)
        }

        return { code: module.code, moduleSideEffects: module.moduleSideEffects, moduleType: 'js' }
      },
    },
  }
}
