import type { PlatformName, PlatformSelect, PlatformValues } from '../PlatformSelect'

function select<IOS, Android>(values: { ios: IOS; android: Android }): IOS | Android
function select<IOS, Android, Web>(values: { ios: IOS; android: Android; web: Web }): IOS | Android | Web
function select(values: PlatformValues): unknown {
  if ('web' in values === false) {
    throw new Error('Platform.select needs a web value in a web build.')
  }
  return values.web
}

export const Platform: { readonly OS: PlatformName; select: PlatformSelect } = {
  OS: 'web',
  select: select,
}
