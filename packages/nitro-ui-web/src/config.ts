/** Where the browser host finds the dev server and the app's packaged assets. */
export interface WebHostConfig {
  /** The dev server's origin. Undefined in release builds. */
  serverURL: string | undefined
  /** The URL packaged images and fonts are served under, ending with `/`. */
  assetsURL: string
  /**
   * The images and fonts packaged with a release build, keyed by resource name. Each lists its files
   * relative to {@linkcode assetsURL}. Bitmap files end in `@<scale>x` before the extension.
   */
  resources: ReadonlyMap<string, readonly string[]>
  /** The element each window renders into. */
  root: HTMLElement
}

let current: WebHostConfig | undefined

export function configureWebHost(config: WebHostConfig): void {
  current = config
}

export function webHostConfig(): WebHostConfig {
  if (current === undefined) throw new Error('The web host is not configured. Start the app through startNitroWeb() from nitro-ui-web.')
  return current
}
