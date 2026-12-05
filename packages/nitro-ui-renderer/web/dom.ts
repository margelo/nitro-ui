import { webHostConfig } from 'nitro-ui-web'

export const systemFontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const styles = `
.nitro-window {
  position: fixed;
  inset: 0;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
  font-family: ${systemFontFamily};
}
.nitro-view {
  position: absolute;
  left: 0;
  top: 0;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  isolation: isolate;
  transform-origin: 50% 50%;
}
.nitro-border {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  border: 0 solid transparent;
  border-radius: inherit;
  pointer-events: none;
  z-index: 1;
}
.nitro-scroll {
  overflow: auto;
  overscroll-behavior: contain;
}
.nitro-hidden-scrollbars {
  scrollbar-width: none;
}
.nitro-hidden-scrollbars::-webkit-scrollbar {
  display: none;
}
.nitro-text {
  display: block;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  margin: 0;
}
.nitro-input {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  resize: none;
  user-select: text;
  -webkit-user-select: text;
}
`

let installed = false

/** Adds the stylesheet the web views share, once per document. */
export function installStyles(): void {
  if (installed) return
  installed = true
  const style = document.createElement('style')
  style.dataset.nitro = 'renderer'
  style.textContent = styles
  document.head.append(style)
}

export function createViewElement(tag: 'div' | 'canvas' = 'div'): HTMLElement {
  installStyles()
  const element = document.createElement(tag)
  element.className = 'nitro-view'
  return element
}

/** Rounds a measured length up to the next device pixel, so text laid out at that width doesn't wrap again. */
export function ceilToPixel(value: number): number {
  const scale = globalThis.devicePixelRatio || 1
  return Math.ceil(value * scale - 0.001) / scale
}

/** The element each window renders into. */
export function windowRoot(): HTMLElement {
  return webHostConfig().root
}
