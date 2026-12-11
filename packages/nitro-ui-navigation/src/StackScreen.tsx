import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { ViewControllerContext, type ColorValue } from 'nitro-ui-renderer'
import { nativeHeaderButtons, type HeaderButton } from './HeaderOptions'
import { NativeScreenHost } from './NativeScreenHost'
import { useViewControllerSize } from './useViewControllerSize'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'
import { NavigationScreen, type ScreenPresentation, type TabBarImage } from './specs/NavigationScreen.nitro'

export function StackScreen({
  children,
  title,
  headerShown,
  headerTintColor,
  headerRightItems,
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
}: {
  children: ReactNode
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  headerRightItems?: HeaderButton[]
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
}) {
  const [screen] = useState(() => new NavigationScreen())
  const size = useViewControllerSize(screen.viewController)
  const nativeHeaderRightItems = useMemo(() => nativeHeaderButtons(headerRightItems), [headerRightItems])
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
        headerRightItems={nativeHeaderRightItems}
        presentation={presentation}
        sharedElementId={sharedElementId}
        sheetAllowedDetents={sheetAllowedDetents}
        sheetInitialDetentIndex={sheetInitialDetentIndex}
        sheetGrabberVisible={sheetGrabberVisible}
        sheetCornerRadius={sheetCornerRadius}
        tabBarImage={tabBarImage}
        tabBarSFSymbol={tabBarSFSymbol}
        tabBarBadge={tabBarBadge}
        layout={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
