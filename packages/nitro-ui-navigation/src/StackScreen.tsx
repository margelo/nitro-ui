import { useLayoutEffect, useState, type ReactNode } from 'react'
import { ViewControllerContext, type ColorValue } from 'nitro-ui-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { useViewControllerSize } from './useViewControllerSize'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'
import { NavigationScreen, type BottomSheetBehaviorOptions, type BottomSheetState, type ModalPresentationStyle, type ScreenPresentation, type SheetPresentationControllerOptions, type TabBarImage } from './specs/NavigationScreen.nitro'

export function StackScreen({
  children,
  title,
  headerShown,
  headerTintColor,
  presentation,
  onAndroidBackPress,
  androidBackTransition,
  sharedElementId,
  modalPresentationStyle,
  sheetPresentationController,
  bottomSheetBehavior,
  sheetGrabberVisible,
  sheetCornerRadius,
  sheetExpandsWhenScrolledToEdge,
  onSelectedDetentIdentifierChange,
  onBottomSheetStateChange,
  tabBarImage,
  tabBarSFSymbol,
  tabBarBadge,
}: {
  children: ReactNode
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  presentation: ScreenPresentation
  onAndroidBackPress?: () => void
  androidBackTransition?: AndroidBackTransition
  sharedElementId: string | undefined
  modalPresentationStyle: ModalPresentationStyle | undefined
  sheetPresentationController: SheetPresentationControllerOptions | undefined
  bottomSheetBehavior: BottomSheetBehaviorOptions | undefined
  sheetGrabberVisible: boolean | undefined
  sheetCornerRadius: number | undefined
  sheetExpandsWhenScrolledToEdge: boolean | undefined
  onSelectedDetentIdentifierChange?: (selectedDetentIdentifier: string | undefined) => void
  onBottomSheetStateChange?: (state: BottomSheetState) => void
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
  useLayoutEffect(() => {
    if (androidBackTransition === undefined) return
    screen.androidBackTransition = androidBackTransition
    return () => { screen.androidBackTransition = undefined }
  }, [screen, androidBackTransition])
  useLayoutEffect(() => {
    if (onSelectedDetentIdentifierChange === undefined) return
    const subscription = screen.addOnSelectedDetentIdentifierChangedListener(onSelectedDetentIdentifierChange)
    return () => subscription.remove()
  }, [screen, onSelectedDetentIdentifierChange])
  useLayoutEffect(() => {
    if (onBottomSheetStateChange === undefined) return
    const subscription = screen.addOnBottomSheetStateChangedListener(onBottomSheetStateChange)
    return () => subscription.remove()
  }, [screen, onBottomSheetStateChange])
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost
        screen={screen}
        title={title}
        headerShown={headerShown}
        headerTintColor={headerTintColor}
        presentation={presentation}
        sharedElementId={sharedElementId}
        modalPresentationStyle={modalPresentationStyle}
        sheetPresentationController={sheetPresentationController}
        bottomSheetBehavior={bottomSheetBehavior}
        sheetGrabberVisible={sheetGrabberVisible}
        sheetCornerRadius={sheetCornerRadius}
        sheetExpandsWhenScrolledToEdge={sheetExpandsWhenScrolledToEdge}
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
