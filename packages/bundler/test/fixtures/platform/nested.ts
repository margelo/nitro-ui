import { Platform } from 'react-nitro-core'

export const value = Platform.select({
  ios: Platform.select({ ios: 'inner iOS', android: 'inner Android' }),
  android: 'outer Android',
})
