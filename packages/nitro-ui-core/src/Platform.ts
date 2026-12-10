import { Platform as NativePlatform } from './specs/Platform.nitro'

export const Platform = {
  /**
   * The platform the app runs on.
   * Release bundles replace it with their platform.
   */
  OS: NativePlatform.OS,

  /**
   * Returns the value for the platform the app runs on.
   * A Mac, where the app runs with Mac Catalyst, uses the `ios` value when `macos` is omitted.
   * Release bundles keep only the value for their platform.
   */
  select<IOS, Android, MacOS = IOS>(values: { ios: IOS; android: Android; macos?: MacOS }): IOS | Android | MacOS {
    switch (NativePlatform.OS) {
      case 'ios':
        return values.ios
      case 'android':
        return values.android
      case 'macos':
        if (values.macos !== undefined) return values.macos
        return values.ios
    }
  },
}
