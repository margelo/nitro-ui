/**
 * Reports an error thrown by app code that the browser host called, like the native UI error handler.
 * Uses the current `console`, which `nitro-ui-runtime` routes to the development error sheet.
 */
export function reportUIError(error: unknown): void {
  globalThis.console.error(error)
}
