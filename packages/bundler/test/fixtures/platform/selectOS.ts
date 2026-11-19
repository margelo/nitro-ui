import { Platform } from 'react-nitro-core'

export const value = Platform.select({ ios: `on ${Platform.OS}`, android: 'android' })
