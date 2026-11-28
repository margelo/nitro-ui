import { useLayoutEffect, useState, type ReactNode } from 'react'
import { ViewControllerContext, type ColorValue } from 'nitro-ui-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { useViewControllerSize } from './useViewControllerSize'
import { NavigationScreen, type ScreenPresentation, type TabBarImage } from './specs/NavigationScreen.nitro'

export function StackScreen({ children, title, headerShown, headerTintColor, presentation, onAndroidBackPress, sharedElementId, sheetAllowedDetents, sheetInitialDetentIndex, sheetGrabberVisible, sheetCornerRadius, tabBarImage, tabBarSFSymbol, tabBarBadge }: {
  children: ReactNode
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  presentation: ScreenPresentation
  onAndroidBackPress?: () => void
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
  useLayoutEffect(() => {
    if (onAndroidBackPress === undefined) return
    screen.onAndroidBackPress = onAndroidBackPress
    return () => { screen.onAndroidBackPress = undefined }
  }, [screen, onAndroidBackPress])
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
        layout={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
