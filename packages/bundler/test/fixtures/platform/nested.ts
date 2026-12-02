import { Platform } from 'nitro-ui-core'

export const value = Platform.select({
  ios: Platform.select({ ios: 'inner iOS', android: 'inner Android' }),
  android: 'outer Android',
})
