import { Platform } from 'nitro-ui-core'
import { androidValue } from './android'
import { iosValue } from './ios'

export const value = Platform.select({ ios: iosValue, android: androidValue })
