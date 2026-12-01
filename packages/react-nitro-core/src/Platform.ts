import { Platform as NativePlatform } from './specs/Platform.nitro'
import type { PlatformName, PlatformSelect, PlatformValues } from './PlatformSelect'

function select<IOS, Android>(values: { ios: IOS; android: Android }): IOS | Android
function select<IOS, Android, Web>(values: { ios: IOS; android: Android; web: Web }): IOS | Android | Web
function select(values: PlatformValues): unknown {
  return values[NativePlatform.OS]
}

export const Platform: { readonly OS: PlatformName; select: PlatformSelect } = {
  /**
   * The platform the app runs on.
   * Release bundles replace it with their platform.
   */
  OS: NativePlatform.OS,

  /**
   * Returns the value for the platform the app runs on.
   * Release bundles keep only the value for their platform.
   */
  select: select,
}
