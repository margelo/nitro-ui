import type { CSS } from './css'

const unitless = new Set([
  'opacity', 'flexGrow', 'flexShrink', 'aspectRatio', 'zIndex', 'fontWeight', 'lineHeight', 'order', 'scale',
])

function propertyName(key: string): string {
  if (key.startsWith('Webkit')) return `-webkit-${key.slice(6).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

function cssValue(key: string, value: unknown): string {
  if (typeof value === 'number') return value !== 0 && unitless.has(key) === false && key.startsWith('--') === false ? `${value}px` : String(value)
  return typeof value === 'string' ? value : ''
}

/** Writes the difference between two style objects to an element, the way React updates the `style` prop. */
export function applyCss(element: HTMLElement, next: CSS, previous: CSS | undefined): void {
  const style = element.style
  if (previous !== undefined) {
    for (const key of Object.keys(previous)) {
      if (key in next === false) style.removeProperty(propertyName(key))
    }
  }
  for (const [key, value] of Object.entries(next)) {
    if (previous !== undefined && Reflect.get(previous, key) === value) continue
    style.setProperty(propertyName(key), cssValue(key, value))
  }
}
