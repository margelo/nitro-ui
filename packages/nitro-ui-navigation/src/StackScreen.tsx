import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { ViewControllerContext, type ColorValue } from 'nitro-ui-renderer'
import { nativeHeaderItems } from './HeaderOptions'
import { NativeScreenHost } from './NativeScreenHost'
import type { NativeHeaderSearchBar } from './specs/HeaderItem'
import type { StackNavigationOptions } from './StackNavigationOptions'
import { useViewControllerSize } from './useViewControllerSize'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'
import { NavigationScreen, type ScreenPresentation, type TabBarImage } from './specs/NavigationScreen.nitro'

export function StackScreen({
  children,
  title,
  headerShown,
  headerTintColor,
  presentation,
  onAndroidBackPress,
  androidBackTransition,
  sharedElementId,
  sheetAllowedDetents,
  sheetInitialDetentIndex,
  sheetGrabberVisible,
  sheetCornerRadius,
  tabBarImage,
  tabBarSFSymbol,
  tabBarBadge,
  header = {},
}: {
  children: ReactNode
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  presentation: ScreenPresentation
  onAndroidBackPress?: () => void
  androidBackTransition?: AndroidBackTransition
  sharedElementId: string | undefined
  sheetAllowedDetents: number[] | undefined
  sheetInitialDetentIndex: number | undefined
  sheetGrabberVisible: boolean | undefined
  sheetCornerRadius: number | undefined
  tabBarImage: TabBarImage | undefined
  tabBarSFSymbol: string | undefined
  tabBarBadge: string | undefined
  header?: HeaderOptions
}) {
  const [screen] = useState(() => new NavigationScreen())
  const size = useViewControllerSize(screen.viewController)
  const { headerLeftItems, headerRightItems, headerSearchBarOptions } = header
  const left = useMemo(() => nativeHeaderItems('left', headerLeftItems), [headerLeftItems])
  const right = useMemo(() => nativeHeaderItems('right', headerRightItems), [headerRightItems])
  const placeholder = headerSearchBarOptions?.placeholder
  const hideWhenScrolling = headerSearchBarOptions?.hideWhenScrolling ?? true
  const hasSearchBar = headerSearchBarOptions !== undefined
  const searchBar = useMemo((): NativeHeaderSearchBar | undefined => {
    return hasSearchBar ? { placeholder: placeholder, hidesWhenScrolling: hideWhenScrolling } : undefined
  }, [hasSearchBar, placeholder, hideWhenScrolling])
  useLayoutEffect(() => {
    screen.onHeaderItemPress = (id) => {
      const handler = left.handlers.get(id) ?? right.handlers.get(id)
      handler?.()
    }
    return () => { screen.onHeaderItemPress = undefined }
  }, [screen, left, right])
  const onChangeText = headerSearchBarOptions?.onChangeText
  const onSearchButtonPress = headerSearchBarOptions?.onSearchButtonPress
  useLayoutEffect(() => {
    screen.onSearchTextChange = onChangeText
    screen.onSearchSubmit = onSearchButtonPress
    return () => {
      screen.onSearchTextChange = undefined
      screen.onSearchSubmit = undefined
    }
  }, [screen, onChangeText, onSearchButtonPress])
  useLayoutEffect(() => {
    if (onAndroidBackPress === undefined) return
    screen.onAndroidBackPress = onAndroidBackPress
    return () => { screen.onAndroidBackPress = undefined }
  }, [screen, onAndroidBackPress])
  useLayoutEffect(() => {
    if (androidBackTransition === undefined) return
    screen.androidBackTransition = androidBackTransition
    return () => { screen.androidBackTransition = undefined }
  }, [screen, androidBackTransition])
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost
        screen={screen}
        title={title}
        headerShown={headerShown}
        headerTintColor={headerTintColor}
        presentation={presentation}
        sharedElementId={sharedElementId}
        sheetAllowedDetents={sheetAllowedDetents}
        sheetInitialDetentIndex={sheetInitialDetentIndex}
        sheetGrabberVisible={sheetGrabberVisible}
        sheetCornerRadius={sheetCornerRadius}
        tabBarImage={tabBarImage}
        tabBarSFSymbol={tabBarSFSymbol}
        tabBarBadge={tabBarBadge}
        headerLeftItems={left.items}
        headerRightItems={right.items}
        headerLargeTitle={header.headerLargeTitle ?? false}
        headerTransparent={header.headerTransparent ?? false}
        headerSearchBar={searchBar}
        layout={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}

type HeaderOptions = Pick<
  StackNavigationOptions,
  'headerLeftItems' | 'headerRightItems' | 'headerLargeTitle' | 'headerTransparent' | 'headerSearchBarOptions'
>
