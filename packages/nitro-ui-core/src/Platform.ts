import { Platform as NativePlatform } from './specs/Platform.nitro'

export const Platform = {
  /**
   * The platform the app runs on.
   * Release bundles replace it with their platform.
   */
  OS: NativePlatform.OS,

  /**
   * Returns the value for the platform the app runs on.
   * The web uses the `android` value when `web` is omitted.
   * Release bundles keep only the value for their platform.
   */
  select<IOS, Android, Web = Android>(values: { ios: IOS; android: Android; web?: Web }): IOS | Android | Web {
    switch (NativePlatform.OS) {
      case 'ios':
        return values.ios
      case 'android':
        return values.android
      case 'web':
        if (values.web !== undefined) return values.web
        return values.android
    }
  },
}
