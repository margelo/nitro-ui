import { Platform } from 'nitro-ui-core'
import { androidValue } from './android'
import { iosValue } from './ios'

export const value = Platform.OS === 'ios' ? iosValue : androidValue
