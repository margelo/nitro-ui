import { Listeners } from 'nitro-ui-web'
import type { EdgeInsets } from '../src/specs/EdgeInsets'

let probe: HTMLElement | undefined
let cached: EdgeInsets | undefined
const listeners = new Listeners<[EdgeInsets]>()

function readProbe(): EdgeInsets {
  if (probe === undefined) {
    probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);'
    document.body.append(probe)
    globalThis.addEventListener('resize', update)
  }
  const style = getComputedStyle(probe)
  return {
    top: Number.parseFloat(style.paddingTop) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
    left: Number.parseFloat(style.paddingLeft) || 0,
  }
}

function update() {
  const next = readProbe()
  const previous = cached
  cached = next
  if (previous === undefined) return
  if (previous.top === next.top && previous.right === next.right && previous.bottom === next.bottom && previous.left === next.left) return
  listeners.emit(next)
}

/** The page's safe-area insets from the `env(safe-area-inset-*)` variables. Requires `viewport-fit=cover`. */
export function windowSafeAreaInsets(): EdgeInsets {
  if (cached === undefined) cached = readProbe()
  return cached
}

export function addSafeAreaListener(listener: (insets: EdgeInsets) => void) {
  windowSafeAreaInsets()
  return listeners.add(listener)
}

export const zeroInsets: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 }
