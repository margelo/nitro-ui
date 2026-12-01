import { replaceHistoryPath } from './history'

/** A navigator that can name the page while it is focused. Deeper navigators win. */
export interface TitleSource {
  depth(): number
  title(): string | undefined
  /** The URL hash describing this navigator's screens, for navigators the browser can go back through. */
  path?(): string | undefined
}

const sources = new Set<TitleSource>()
let scheduled = false

function apply(): void {
  scheduled = false
  let best: { depth: number; title: string } | undefined
  let bestPath: { depth: number; path: string } | undefined
  for (const source of sources) {
    const title = source.title()
    if (title === undefined) continue
    const depth = source.depth()
    if (best === undefined || depth > best.depth) best = { depth: depth, title: title }
    const path = source.path?.()
    if (path !== undefined && (bestPath === undefined || depth > bestPath.depth)) bestPath = { depth: depth, path: path }
  }
  if (best !== undefined && document.title !== best.title) document.title = best.title
  if (bestPath !== undefined && settling === 0) replaceHistoryPath(bestPath.path)
}

let settling = 0

/** Holds URL updates while the browser moves through history, so they apply to the entry it lands on. */
export function settleHistory(): void {
  settling++
  window.addEventListener('popstate', () => {
    settling--
    scheduleTitleUpdate()
  }, { once: true })
}

/** Updates `document.title` from the deepest focused navigator after the current commit. */
export function scheduleTitleUpdate(): void {
  if (scheduled) return
  scheduled = true
  queueMicrotask(apply)
}

export function registerTitleSource(source: TitleSource): () => void {
  sources.add(source)
  scheduleTitleUpdate()
  return () => {
    sources.delete(source)
    scheduleTitleUpdate()
  }
}

/** Counts the navigators above one, so nested navigators can outrank their parents. */
export function navigatorDepth(navigation: { getParent(): unknown }): number {
  let depth = 0
  let parent: unknown = navigation.getParent()
  while (typeof parent === 'object' && parent !== null && 'getParent' in parent && typeof parent.getParent === 'function') {
    depth++
    parent = parent.getParent()
  }
  return depth
}
