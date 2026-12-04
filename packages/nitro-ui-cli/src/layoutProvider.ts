import { join, resolve } from 'node:path'
import type { AppConfig } from './appConfig'
import { packageDirectory } from './packageDirectory'

/** The directory of the app's layout provider: the one `app.json` names, or Starlight, which the CLI depends on. */
export function layoutProviderDirectory(root: string, config: AppConfig): string {
  const frameworkDirectory = resolve(import.meta.dir, '..')
  const name = config.layoutEngine ?? 'nitro-ui-layout-starlight'
  const from = config.layoutEngine === undefined ? frameworkDirectory : root
  return packageDirectory(name, from)
}

/** The layout provider's engine compiled to WebAssembly, which web builds load. */
export async function webLayoutEngine(root: string, config: AppConfig): Promise<string> {
  const provider = layoutProviderDirectory(root, config)
  const path = join(provider, 'web/layout.wasm')
  if (await Bun.file(path).exists() === false) {
    throw new Error(`${path} does not exist. Run \`bun run build:web\` in ${provider} to compile the layout engine for the web.`)
  }
  return path
}
