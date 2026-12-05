import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join, resolve } from 'node:path'
import { build, type Plugin } from 'rolldown'
import { z } from 'zod'
import { bundle, type AppPlugins } from './bundle'
import { webResourcesFile } from './writeAssets'

const resourcesSchema = z.record(z.string(), z.array(z.string()))

const manifestSchema = z.object({
  name: z.string().optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
  exports: z.unknown().optional(),
})

function hasWebExport(exports: unknown) {
  return exports instanceof Object && Object.hasOwn(exports, './web')
}

async function readManifest(directory: string) {
  const contents = await readFile(join(directory, 'package.json'), 'utf8')
  return manifestSchema.parse(JSON.parse(contents))
}

/**
 * Finds the packages in the app's dependency graph that export `./web`, each package's browser implementations.
 * Packages that hide their `package.json` behind `exports` have no NitroUI code and are skipped.
 */
export async function webPackages(project: string): Promise<string[]> {
  const found = new Map<string, string>()
  const visited = new Set<string>()
  async function visit(directory: string) {
    if (visited.has(directory)) return
    visited.add(directory)
    const manifest = await readManifest(directory)
    if (manifest.name !== undefined && hasWebExport(manifest.exports)) found.set(manifest.name, directory)
    const require = createRequire(join(directory, 'package.json'))
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      let path: string
      try {
        path = require.resolve(`${name}/package.json`)
      } catch {
        continue
      }
      await visit(dirname(path))
    }
  }
  await visit(project)
  return [...found.keys()].sort()
}

/** How the generated web entry starts the app. Paths are relative to the page. */
export interface WebStart {
  layout: string
  scripts: string[]
  /** Where the dev client finds the dev server. Unset for release builds. */
  devServer: boolean
  resources?: Record<string, string[]>
}

const hostEntry = '\0nitro-web-host'

function hostEntryPlugin(host: string, imports: string[], start: WebStart): Plugin {
  const options = {
    layout: start.layout,
    scripts: start.scripts,
    resources: start.resources ?? {},
  }
  const lines = imports.map((path) => `import ${JSON.stringify(path)};`)
  const serverURL = start.devServer ? ', serverURL: location.origin' : ''
  const code = `${lines.join('\n')}
import { startNitroWeb } from ${JSON.stringify(host)};
startNitroWeb({ ...${JSON.stringify(options)}${serverURL} }).catch((error) => { console.error(error) });
`
  return {
    name: 'nitro-web-host',
    resolveId(source) {
      return source === hostEntry ? hostEntry : null
    },
    load(id) {
      return id === hostEntry ? { code: code, moduleSideEffects: true } : null
    },
  }
}

/**
 * Bundles the browser host that stands in for the native app: the Nitro module proxy, each package's web implementations, and the start call.
 * Development hosts also include the dev tools' web implementations.
 */
export async function bundleWebHost(project: string, start: WebStart, file?: string) {
  const bundler = resolve(import.meta.dir, '..')
  const host = Bun.resolveSync('nitro-ui-web', bundler)
  // The host proxy has to exist before any package registers its classes.
  const install = Bun.resolveSync('nitro-ui-web/install', bundler)
  // Only development hosts get the dev tools, which come with the bundler.
  const packages = (await webPackages(project)).filter((name) => name !== 'nitro-ui-dev')
  const modules = packages.map((name) => Bun.resolveSync(`${name}/web`, project))
  const development = start.devServer
  if (development) modules.push(Bun.resolveSync('nitro-ui-dev/web', bundler))
  return build({
    input: hostEntry,
    plugins: [hostEntryPlugin(host, [install, ...modules], start)],
    platform: 'browser',
    transform: { define: { __DEV__: String(development) } },
    write: file !== undefined,
    output: { file: file, format: 'iife', minify: development === false },
  })
}

/** The page that loads the web host. The splash element covers the page until the app hides it. */
export function webPage(title: string, host = 'host.js') {
  const escaped = title.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`)
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${escaped}</title>
    <style>
      html { color-scheme: light dark; }
      html, body { margin: 0; height: 100%; overflow: hidden; }
      #nitro-splash { position: fixed; inset: 0; z-index: 100; background: Canvas; }
    </style>
  </head>
  <body>
    <div id="nitro-splash"></div>
    <script src="${host}"></script>
  </body>
</html>
`
}

/** Renames a built file to include a hash of its contents, so a deploy never serves a stale copy from a cache. */
async function addContentHash(directory: string, file: string) {
  const path = join(directory, file)
  const contents = await readFile(path)
  const hash = new Bun.CryptoHasher('sha256').update(contents).digest('hex').slice(0, 16)
  const extension = extname(file)
  const hashed = `${file.slice(0, -extension.length)}.${hash}${extension}`
  await rename(path, join(directory, hashed))
  return hashed
}

/**
 * Builds a web app into a directory: the page, the host, the app bundle, the layout engine, and the app's images and fonts.
 * Every file except `index.html` has a content hash in its name, so hosts can cache them indefinitely.
 */
export async function bundleWeb(options: {
  project: string
  entry: string
  output: string
  release: boolean
  /** The layout provider's `layout.wasm`. */
  layout: string
  title: string
  reactCompiler?: boolean
  appPlugins?: AppPlugins
}) {
  const { output } = options
  await rm(output, { recursive: true, force: true })
  await mkdir(output, { recursive: true })
  const assets = join(output, 'assets')
  const mode = options.release ? 'production' : 'development'
  await bundle(options.entry, join(output, 'app.js'), { mode: mode, platform: 'web', webAssetsDirectory: assets, reactCompiler: options.reactCompiler, appPlugins: options.appPlugins })
  const app = await addContentHash(output, 'app.js')
  const resourcesPath = join(assets, webResourcesFile)
  const manifest = await readFile(resourcesPath, 'utf8')
  const resources = resourcesSchema.parse(JSON.parse(manifest))
  // The host carries the resource list, so the separate manifest isn't deployed.
  await rm(resourcesPath)
  await copyFile(options.layout, join(output, 'layout.wasm'))
  const layout = await addContentHash(output, 'layout.wasm')
  await bundleWebHost(options.project, { layout: layout, scripts: [app], devServer: false, resources: resources }, join(output, 'host.js'))
  const host = await addContentHash(output, 'host.js')
  await writeFile(join(output, 'index.html'), webPage(options.title, host))
}
