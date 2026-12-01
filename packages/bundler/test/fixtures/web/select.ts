import { Platform } from 'react-nitro-core'

export const value = Platform.select({ ios: 'ios-value', android: 'android-value', web: 'web-value' })
export const os = Platform.OS
