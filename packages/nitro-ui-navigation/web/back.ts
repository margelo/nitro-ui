import { browser, reportUIError } from 'nitro-ui-web'
import type { WebNavigationScreen } from './screen'

/** A navigator that the browser's Back button can step back in. */
export interface BackTarget {
  readonly element: HTMLElement
  /** Whether {@linkcode goBack} has a screen or sheet to close. */
  canGoBack(): boolean
  goBack(): void
}

// Weak, so the list never keeps a navigator React removed. Removed navigators are disconnected, which also skips them.
const targets = new Set<WeakRef<BackTarget>>()
const sheetOwners = new WeakMap<Element, WeakRef<BackTarget>>()
// While any navigator can go back, the page keeps one extra history entry, so Back reaches the app instead of leaving it.
let hasHistoryEntry = isHistoryEntry(globalThis.history.state)
let isRemovingHistoryEntry = false
let isSyncScheduled = false

function isHistoryEntry(state: unknown) {
  return typeof state === 'object' && state !== null && 'nitroBack' in state
}

export function addBackTarget(target: BackTarget) {
  targets.add(new WeakRef(target))
  scheduleBackSync()
}

/** Records which navigator closes a sheet, for Back while the sheet is on top. */
export function setSheetOwner(panel: Element, owner: BackTarget) {
  sheetOwners.set(panel, new WeakRef(owner))
}

function liveTargets(): BackTarget[] {
  const live: BackTarget[] = []
  for (const reference of targets) {
    const target = reference.deref()
    if (target === undefined) {
      targets.delete(reference)
    } else {
      live.push(target)
    }
  }
  return live
}

/** Runs a screen's Back override like Android does, or the navigator's default action when it has none. */
export function goBackFrom(screen: WebNavigationScreen | undefined, defaultAction: () => void) {
  const override = screen?.onAndroidBackPress
  if (override === undefined) {
    defaultAction()
    return
  }
  try {
    override()
  } catch (error) {
    reportUIError(error)
  }
}

function isActive(target: BackTarget) {
  const element = target.element
  return element.isConnected && element.closest('.nitro-nav-inactive, [hidden]') === null
}

/** The candidate that no other candidate is nested in, preferring the last one in the page. */
function innermost(candidates: readonly BackTarget[]) {
  const nested = candidates.filter((candidate) => candidates.every((other) => other === candidate || candidate.element.contains(other.element) === false))
  return nested.at(-1)
}

/** The navigator Back steps back in: inside the topmost sheet when one is open, as on Android. */
function backTarget(): BackTarget | undefined {
  const candidates = liveTargets().filter((target) => isActive(target) && target.canGoBack())
  const sheet = [...document.querySelectorAll('.nitro-sheet:not(.nitro-sheet-closing)')].at(-1)
  if (sheet === undefined) return innermost(candidates)
  const inside = innermost(candidates.filter((target) => sheet.contains(target.element)))
  return inside ?? sheetOwners.get(sheet)?.deref()
}

/** Adds or removes the extra history entry after navigation changes. */
export function scheduleBackSync() {
  if (isSyncScheduled) return
  isSyncScheduled = true
  browser.queueMicrotask(() => {
    isSyncScheduled = false
    const canGoBack = backTarget() !== undefined
    if (canGoBack && hasHistoryEntry === false) {
      globalThis.history.pushState({ nitroBack: true }, '')
      hasHistoryEntry = true
    } else if (canGoBack === false && hasHistoryEntry && isRemovingHistoryEntry === false) {
      hasHistoryEntry = false
      isRemovingHistoryEntry = true
      globalThis.history.back()
    }
  })
}

globalThis.addEventListener('popstate', () => {
  if (isRemovingHistoryEntry) {
    isRemovingHistoryEntry = false
    scheduleBackSync()
    return
  }
  hasHistoryEntry = false
  backTarget()?.goBack()
  scheduleBackSync()
})
