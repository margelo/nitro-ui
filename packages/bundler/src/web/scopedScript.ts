/**
 * Browsers run the dev bundle and its hot updates as classic scripts, where top-level functions and vars become
 * window properties, so a module's `Text` or `Image` would replace the browser's. The wrapper stays on the first
 * line, which keeps every other line where its source map expects it.
 */
export function scopedScript(code: string): string {
  return `(function () {${code}\n})();`
}
