/** The platforms React Nitro runs on. */
export type PlatformName = 'ios' | 'android' | 'web'

/** Returns the value for the platform the app runs on. A web build requires the `web` value. */
export interface PlatformSelect {
  <IOS, Android>(values: { ios: IOS; android: Android }): IOS | Android
  <IOS, Android, Web>(values: { ios: IOS; android: Android; web: Web }): IOS | Android | Web
}

/** Values accepted by {@linkcode PlatformSelect}. */
export type PlatformValues = { ios: unknown; android: unknown; web?: unknown }
