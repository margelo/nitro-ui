import { browser } from './browser'
import { configureWebHost, type WebHostConfig } from './config'
import { reportUIError } from './errors'
import { loadLayoutEngine } from './layout'

/** How the generated web entry starts an app. */
export interface StartOptions {
  /** URL of the layout provider's `layout.wasm`. */
  layout: string
  /** Scripts run in order once the host is ready: the dev client and app bundle, or the release bundle. */
  scripts: string[]
  /** The dev server's origin, in development. */
  serverURL?: string
  /** The URL packaged images and fonts are served under. Defaults to `assets/` next to the page. */
  assetsURL?: string
  /** The images and fonts packaged with a release build, keyed by resource name. See {@linkcode WebHostConfig.resources}. */
  resources?: Record<string, string[]>
  /** The element the app renders into. Defaults to `document.body`. */
  root?: HTMLElement
}

function loadScript(source: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = source
    script.async = false
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(`Loading ${source} failed.`))
    document.head.append(script)
  })
}

/** Loads the layout engine, then runs the app's scripts against the browser host. */
export async function startNitroWeb(options: StartOptions): Promise<void> {
  const assetsURL = new browser.URL(options.assetsURL ?? 'assets/', document.baseURI)
  configureWebHost({
    serverURL: options.serverURL,
    assetsURL: assetsURL.href,
    resources: new Map(Object.entries(options.resources ?? {})),
    root: options.root ?? document.body,
  })
  globalThis.addEventListener('error', (event) => reportUIError(event.error ?? event.message))
  globalThis.addEventListener('unhandledrejection', (event) => reportUIError(event.reason))
  await loadLayoutEngine(options.layout)
  for (const script of options.scripts) await loadScript(script)
}
