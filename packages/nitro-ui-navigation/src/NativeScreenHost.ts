import { processColor, registerView, viewPropsSetters, type ColorValue, type SharedViewProps } from 'nitro-ui-renderer'
import type { BottomSheetBehaviorOptions, ModalPresentationStyle, NavigationScreen, ScreenPresentation, SheetPresentationControllerOptions, TabBarImage } from './specs/NavigationScreen.nitro'

interface NativeScreenHostProps extends SharedViewProps {
  screen: NavigationScreen
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  presentation: ScreenPresentation
  sharedElementId: string | undefined
  modalPresentationStyle: ModalPresentationStyle | undefined
  sheetPresentationController: SheetPresentationControllerOptions | undefined
  bottomSheetBehavior: BottomSheetBehaviorOptions | undefined
  sheetGrabberVisible: boolean | undefined
  sheetCornerRadius: number | undefined
  sheetExpandsWhenScrolledToEdge: boolean | undefined
  tabBarImage: TabBarImage | undefined
  tabBarSFSymbol: string | undefined
  tabBarBadge: string | undefined
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationScreen: { view: NavigationScreen; props: NativeScreenHostProps }
  }
}

export const NativeScreenHost = registerView('NavigationScreen', (props) => props.screen, {
  ...viewPropsSetters,
  headerShown: (screen, shown) => { screen.headerShown = shown },
  presentation: (screen, presentation) => { screen.presentation = presentation },
  title: (screen, title) => { screen.title = title },
  headerTintColor: (screen, color) => { screen.headerTintColor = color === undefined ? undefined : processColor(color) },
  sharedElementId: (screen, id) => { screen.sharedElementId = id },
  modalPresentationStyle: (screen, style) => { screen.modalPresentationStyle = style },
  sheetPresentationController: (screen, options) => { screen.sheetPresentationController = options },
  bottomSheetBehavior: (screen, options) => { screen.bottomSheetBehavior = options },
  sheetGrabberVisible: (screen, visible) => { screen.sheetGrabberVisible = visible },
  sheetCornerRadius: (screen, radius) => { screen.sheetCornerRadius = radius },
  sheetExpandsWhenScrolledToEdge: (screen, expands) => { screen.sheetExpandsWhenScrolledToEdge = expands },
  tabBarImage: (screen, image) => { screen.tabBarImage = image },
  tabBarSFSymbol: (screen, symbol) => { screen.tabBarSFSymbol = symbol },
  tabBarBadge: (screen, badge) => { screen.tabBarBadge = badge },
})
