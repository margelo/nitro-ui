// Renderer stub: real COMPILED_STYLE brand and real color parsing; native hooks replaced.
export { COMPILED_STYLE } from '../../../nitro-ui-renderer/src/CompiledStyle'
export { processColor } from '../../../nitro-ui-renderer/src/ColorValue'

const INSETS = { top: 47, right: 0, bottom: 34, left: 0 }

export function useBreakpoint(_breakpoints: unknown): string {
  return 'md'
}

export function useSafeAreaInsets() {
  return INSETS
}

const subscription = Object.assign(() => {}, { remove() {} })

export const Appearance: Record<string, unknown> = new Proxy({}, {
  get(_target, property) {
    if (property === 'getColorScheme') return () => 'light'
    return () => subscription
  },
})
