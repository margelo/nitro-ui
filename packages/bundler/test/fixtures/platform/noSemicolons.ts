import { Platform } from 'react-nitro-core'

export const marker = { name: 'marker' }
Platform.select({ ios: () => console.log(marker), android: () => {} })()

export function guarded(enabled: boolean) {
  if (enabled) Platform.select({ ios: () => console.log('guarded-ios'), android: () => {} })()
}

export function returned() {
  return Platform.select({ ios: { name: 'returned-ios' }, android: { name: 'returned-android' } })
}
