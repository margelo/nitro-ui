import type { EdgeInsets } from '../specs/EdgeInsets'

const zero: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 }
let probe: HTMLElement | undefined
let cached: EdgeInsets | undefined
const listeners = new Set<() => void>()
let listening = false

function measure(): EdgeInsets {
  if (typeof document === 'undefined') return zero
  if (probe === undefined) {
    probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
    document.documentElement.append(probe)
  }
  const style = getComputedStyle(probe)
  return {
    top: parseFloat(style.paddingTop) || 0,
    right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
    left: parseFloat(style.paddingLeft) || 0,
  }
}

function update(): void {
  const next = measure()
  const previous = cached
  cached = next
  if (previous !== undefined && previous.top === next.top && previous.right === next.right &&
      previous.bottom === next.bottom && previous.left === next.left) return
  for (const listener of [...listeners]) listener()
}

/** The viewport's safe area insets from `env(safe-area-inset-*)`. */
export function windowSafeAreaInsets(): EdgeInsets {
  cached ??= measure()
  return cached
}

export function subscribeToWindowSafeArea(listener: () => void): () => void {
  listeners.add(listener)
  if (listening === false && typeof window !== 'undefined') {
    listening = true
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
  }
  return () => {
    listeners.delete(listener)
  }
}

/** Insets of an element's border box that overlap the window's unsafe edges, like UIKit's `safeAreaInsets`. */
export function elementSafeAreaInsets(element: Element): EdgeInsets {
  if (element.isConnected === false) return zero
  const window = windowSafeAreaInsets()
  if (window.top === 0 && window.right === 0 && window.bottom === 0 && window.left === 0) return zero
  const rect = element.getBoundingClientRect()
  const viewportWidth = document.documentElement.clientWidth
  const viewportHeight = document.documentElement.clientHeight
  return {
    top: Math.max(0, window.top - rect.top),
    right: Math.max(0, window.right - (viewportWidth - rect.right)),
    bottom: Math.max(0, window.bottom - (viewportHeight - rect.bottom)),
    left: Math.max(0, window.left - rect.left),
  }
}
