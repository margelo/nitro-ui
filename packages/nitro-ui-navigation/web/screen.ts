import { cssColor } from 'nitro-ui-web'
import { WebView, WebViewController } from 'nitro-ui-renderer/web'
import type { View } from 'nitro-ui-renderer/hybrids'
import type { AndroidBackTransition } from '../src/specs/AndroidBackTransition'
import type { NavigationScreen, ScreenPresentation, TabBarImage } from '../src/specs/NavigationScreen.nitro'
import type { NavigationSharedElement } from '../src/specs/NavigationSharedElement.nitro'

/** A view whose children are screens that it places in its own elements. */
export abstract class WebScreenContainer extends WebView {
  /** Runs after a child screen's properties change. */
  abstract screenChanged(screen: WebNavigationScreen): void

  protected override acceptChild(child: View): WebView {
    if ((child instanceof WebNavigationScreen) === false) throw new Error('A navigation container only accepts navigation screens.')
    return child
  }

  protected adoptScreen(child: View): WebNavigationScreen {
    const view = this.adoptChild(child)
    if ((view instanceof WebNavigationScreen) === false) throw new Error('A navigation container only accepts navigation screens.')
    return view
  }

  protected releaseScreen(screen: WebNavigationScreen): boolean {
    return this.releaseChild(screen)
  }
}

/** Moves a screen within a list as `insertBefore` does, or appends it when `before` is undefined. */
export function placeScreen(screens: WebNavigationScreen[], screen: WebNavigationScreen, before: WebNavigationScreen | undefined) {
  if (screen === before) return screens
  const rest = screens.filter((other) => other !== screen)
  if (before === undefined) return [...rest, screen]
  const index = rest.indexOf(before)
  if (index === -1) throw new Error('The screen to insert before is not in this container.')
  return [...rest.slice(0, index), screen, ...rest.slice(index)]
}

/** A screen whose view is its controller's root view. The container that shows it positions that view. */
export class WebNavigationScreen extends WebView implements NavigationScreen {
  readonly viewController: WebViewController
  headerShown = true
  presentation: ScreenPresentation = 'card'
  onAndroidBackPress: (() => void) | undefined
  androidBackTransition: AndroidBackTransition | undefined
  title: string | undefined
  headerTintColor: number | undefined
  sharedElementId: string | undefined
  tabBarImage: TabBarImage | undefined
  tabBarBadge: string | undefined
  sheetAllowedDetents: number[] | undefined
  sheetInitialDetentIndex: number | undefined
  sheetGrabberVisible: boolean | undefined
  sheetCornerRadius: number | undefined
  /** The header tint as CSS, or undefined for the system color. */
  headerTint: string | undefined

  constructor(controller = new WebViewController({ embedded: true })) {
    super({ element: controller.element })
    this.viewController = controller
    this.element.style.backgroundColor = 'Canvas'
  }

  get tabBarSFSymbol(): string | undefined {
    return undefined
  }

  set tabBarSFSymbol(symbol: string | undefined) {
    if (symbol !== undefined) throw new Error('SF Symbols are only available on iOS. Use Platform.select to pass an image on the web.')
  }

  override setFrame() {
    // The container positions the controller's view. The layout engine positions the screen's children.
  }

  override getFrame() {
    return this.viewController.view.getFrame()
  }

  /** The sheet heights as fractions of the available height, from lowest to highest. */
  get sheetDetents(): number[] {
    const detents = this.sheetAllowedDetents
    if (detents === undefined || detents.length === 0) return [1]
    return detents
  }

  /** The index in {@linkcode sheetDetents} a sheet opens at. */
  get initialSheetDetentIndex(): number {
    const index = this.sheetInitialDetentIndex ?? 0
    if (index === -1) return this.sheetDetents.length - 1
    return index
  }

  override afterUpdate() {
    if (this.headerTintColor === undefined) {
      this.headerTint = undefined
    } else {
      this.headerTint = cssColor(this.headerTintColor)
    }
    const detents = this.sheetDetents
    if (detents.some((detent, index) => index > 0 && detent < (detents[index - 1] ?? 0))) {
      throw new Error('sheetAllowedDetents must go from lowest to highest.')
    }
    if (detents.some((detent) => detent <= 0 || detent > 1)) {
      throw new Error('sheetAllowedDetents heights must be above 0 and at most 1.')
    }
    const index = this.sheetInitialDetentIndex
    if (index !== undefined && index !== -1 && (Number.isInteger(index) === false || index < 0 || index >= detents.length)) {
      throw new Error(`sheetInitialDetentIndex ${index} is out of range for ${detents.length} sheet heights.`)
    }
    const parent = this.parentView
    if (parent instanceof WebScreenContainer) parent.screenChanged(this)
  }
}

/** Marks a view for a shared element transition. Web screens change without one, so the identifier is unused. */
export class WebNavigationSharedElement extends WebView implements NavigationSharedElement {
  sharedElementId: string | undefined
}
