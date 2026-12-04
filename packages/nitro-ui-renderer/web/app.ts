import { browser, HybridObject, layout, Listeners, reportUIError } from 'nitro-ui-web'
import type { Appearance, ColorSchemeName, ColorSchemeOverride } from '../src/specs/Appearance.nitro'
import type { Application } from '../src/specs/Application.nitro'
import type { EdgeInsets } from '../src/specs/EdgeInsets'
import type { Fonts } from '../src/specs/Fonts.nitro'
import type { Keyboard, KeyboardDismissOptions } from '../src/specs/Keyboard.nitro'
import type { Screen } from '../src/specs/Screen.nitro'
import type { Size } from '../src/specs/Size'
import type { ModifierKey, ViewController } from '../src/specs/ViewController.nitro'
import type { Window } from '../src/specs/Window.nitro'
import type { WindowScene } from '../src/specs/WindowScene.nitro'
import { installStyles, windowRoot } from './dom'
import { registerFont } from './fonts'
import { addLayoutRoot } from './relayout'
import { addSafeAreaListener, windowSafeAreaInsets } from './safeArea'
import { WebTextInput } from './TextInput'
import { WebContainerView } from './View'

const splashElementId = 'nitro-splash'

function windowSize(): Size {
  const root = windowRoot()
  return { width: root.clientWidth || globalThis.innerWidth, height: root.clientHeight || globalThis.innerHeight }
}

/** The bottom of the layout viewport covered by an on-screen keyboard, from the visual viewport. */
function keyboardHeight(): number {
  const viewport = globalThis.visualViewport
  if (viewport === null) return 0
  return Math.max(0, globalThis.innerHeight - viewport.height - viewport.offsetTop)
}

const modifierProperties = {
  command: 'metaKey',
  alternate: 'altKey',
  control: 'ctrlKey',
  shift: 'shiftKey',
} as const

const uiKitKeyNames: Record<string, string> = {
  'UIKeyInputEscape': 'Escape',
  'UIKeyInputUpArrow': 'ArrowUp',
  'UIKeyInputDownArrow': 'ArrowDown',
  'UIKeyInputLeftArrow': 'ArrowLeft',
  'UIKeyInputRightArrow': 'ArrowRight',
  '\r': 'Enter',
  '\t': 'Tab',
  '\b': 'Backspace',
  ' ': ' ',
}

function matchesKey(event: KeyboardEvent, key: string, modifiers: readonly ModifierKey[]) {
  const expected = uiKitKeyNames[key] ?? key
  if (event.key.toLowerCase() !== expected.toLowerCase()) return false
  for (const [modifier, property] of Object.entries(modifierProperties)) {
    const required = modifiers.some((value) => value === modifier)
    if (event[property] !== required) return false
  }
  return true
}

export class WebViewController extends HybridObject implements ViewController {
  readonly #root = new WebContainerView()
  readonly #sizeListeners = new Listeners<[Size]>()
  readonly #safeAreaListeners = new Listeners<[EdgeInsets]>()
  readonly #keyboardListeners = new Listeners<[number]>()
  #size: Size
  #presented: WebViewController | undefined
  #presenter: WebViewController | undefined
  #keyboardInset = 0

  /**
   * @param options.embedded Whether a container such as a navigation stack sizes this controller's view
   * through {@linkcode setEmbeddedFrame}. Other controllers fill the window.
   */
  constructor(options?: { embedded?: boolean }) {
    super()
    installStyles()
    this.#size = windowSize()
    this.#root.setFrame({ x: 0, y: 0, width: this.#size.width, height: this.#size.height })
    addSafeAreaListener((insets) => this.#safeAreaListeners.emit(insets))
    globalThis.visualViewport?.addEventListener('resize', this.#updateKeyboard)
    globalThis.visualViewport?.addEventListener('scroll', this.#updateKeyboard)
    if (options?.embedded === true) return
    new ResizeObserver(() => this.#resize()).observe(windowRoot())
    addLayoutRoot(this)
  }

  /** Positions an embedded controller's view in its container. Size listeners run after the current task's work. */
  setEmbeddedFrame(frame: { x: number; y: number; width: number; height: number }) {
    this.#root.setFrame(frame)
    if (frame.width === this.#size.width && frame.height === this.#size.height) return
    const size = { width: frame.width, height: frame.height }
    this.#size = size
    // Containers move screens while React commits, and size listeners update React state.
    browser.queueMicrotask(() => {
      if (this.#size === size) this.#sizeListeners.emit(size)
    })
  }

  get view() {
    return this.#root
  }

  get element() {
    return this.#root.element
  }

  get keyboardInset() {
    return this.#keyboardInset
  }

  relayout() {
    const { width, height } = this.#root.getFrame()
    layout.solve(this.#root.layoutNodePtr, width, height)
  }

  #resize() {
    const size = windowSize()
    if (size.width === this.#size.width && size.height === this.#size.height) return
    this.#size = size
    this.#root.setFrame({ x: 0, y: 0, width: size.width, height: size.height })
    this.#sizeListeners.emit(size)
  }

  #updateKeyboard = () => {
    const covered = keyboardHeight() - windowSafeAreaInsets().bottom
    const inset = Math.max(0, covered)
    if (inset === this.#keyboardInset) return
    this.#keyboardInset = inset
    this.#keyboardListeners.emit(inset)
  }

  addOnKeyboardInsetChangedListener(listener: (inset: number) => void) {
    return this.#keyboardListeners.add(listener)
  }

  addOnSafeAreaInsetsChangedListener(listener: (insets: EdgeInsets) => void) {
    return this.#safeAreaListeners.add(listener)
  }

  addOnSizeChangedListener(listener: (size: Size) => void) {
    return this.#sizeListeners.add(listener)
  }

  present(other: ViewController, animated: boolean, completion: () => void) {
    if ((other instanceof WebViewController) === false) throw new Error('Expected a view controller created by the web renderer.')
    if (this.#presented !== undefined) throw new Error('This view controller is already presenting another view controller.')
    const host = this.element.closest('.nitro-window')
    if (host === null) throw new Error('Cannot present from a view controller that is not in a window.')
    this.#presented = other
    other.#presenter = this
    other.element.style.zIndex = '1'
    host.append(other.element)
    other.#resize()
    runAfter(animated ? other.element.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], slideOptions) : undefined, completion)
  }

  dismiss(animated: boolean, completion: () => void) {
    // Like UIKit, a presenting controller dismisses what it presents, and a presented one asks its presenter.
    const presented = this.#presented ?? this
    const presenter = presented.#presenter
    if (presenter === undefined) {
      runAfter(undefined, completion)
      return
    }
    presenter.#presented = undefined
    presented.#presenter = undefined
    const element = presented.element
    const animation = animated ? element.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { ...slideOptions, fill: 'forwards' }) : undefined
    runAfter(animation, () => {
      element.remove()
      element.style.removeProperty('z-index')
      animation?.cancel()
      completion()
    })
  }

  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void) {
    const listener = (event: KeyboardEvent) => {
      if (this.element.isConnected === false || this.#presented !== undefined) return
      if (matchesKey(event, key, modifiers) === false) return
      event.preventDefault()
      try {
        onPress()
      } catch (error) {
        reportUIError(error)
      }
    }
    globalThis.addEventListener('keydown', listener)
    return {
      remove: () => globalThis.removeEventListener('keydown', listener),
    }
  }
}

const slideOptions: KeyframeAnimationOptions = { duration: 350, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

function runAfter(animation: Animation | undefined, completion: () => void) {
  const run = () => {
    try {
      completion()
    } catch (error) {
      reportUIError(error)
    }
  }
  if (animation === undefined) {
    browser.queueMicrotask(run)
    return
  }
  animation.finished.then(run, run)
}

export class WebScreen extends HybridObject implements Screen {
  get size(): Size {
    return { width: globalThis.screen.width, height: globalThis.screen.height }
  }

  get displayScale() {
    return globalThis.devicePixelRatio || 1
  }

  /** Browsers don't expose the display brightness, so this reports full brightness. */
  get brightness() {
    return 1
  }
}

export class WebWindowScene extends HybridObject implements WindowScene {
  readonly windows: WebWindow[] = []
}

export class WebWindow extends HybridObject implements Window {
  readonly #element = document.createElement('div')
  readonly #controller: WebViewController
  #showsSplashScreen = false

  constructor(scene: WindowScene, rootViewController: ViewController) {
    super()
    if ((scene instanceof WebWindowScene) === false || (rootViewController instanceof WebViewController) === false) {
      throw new Error('Expected a window scene and view controller created by the web renderer.')
    }
    installStyles()
    this.#element.className = 'nitro-window'
    this.#controller = rootViewController
    this.#element.append(rootViewController.element)
    scene.windows.push(this)
  }

  get screen() {
    return new WebScreen()
  }

  makeKeyAndVisible() {
    if (this.#element.isConnected === false) windowRoot().append(this.#element)
    if (this.#showsSplashScreen === false) removeSplashScreen()
    this.#controller.relayout()
  }

  /** Keeps the page's `#nitro-splash` element, from the web template, until {@linkcode hideSplashScreen}. */
  showSplashScreen(_resourceName: string) {
    this.#showsSplashScreen = true
  }

  hideSplashScreen() {
    this.#showsSplashScreen = false
    removeSplashScreen()
  }

  override dispose() {
    this.#element.remove()
  }
}

function removeSplashScreen() {
  document.getElementById(splashElementId)?.remove()
}

export class WebApplication extends HybridObject implements Application {
  static readonly supportsShadows = true

  static createView() {
    return new WebContainerView()
  }

  static createTextInput(multiline: boolean) {
    return new WebTextInput(multiline)
  }

  static registerRoot(onSceneCreated: (scene: WindowScene) => Window) {
    // The scene connects after the bundle finishes running, like a native scene delegate.
    browser.setTimeout(() => {
      const scene = new WebWindowScene()
      try {
        const window = onSceneCreated(scene)
        window.makeKeyAndVisible()
      } catch (error) {
        reportUIError(error)
      }
    }, 0)
  }

  static reloadRuntime() {
    globalThis.location.reload()
  }
}

const darkQuery = globalThis.matchMedia('(prefers-color-scheme: dark)')
const colorSchemeListeners = new Listeners<[ColorSchemeName]>()
let colorSchemeOverride: ColorSchemeOverride = 'auto'

function currentColorScheme(): ColorSchemeName {
  if (colorSchemeOverride !== 'auto') return colorSchemeOverride
  return darkQuery.matches ? 'dark' : 'light'
}

// Lets system colors such as `Canvas`, form controls, and scroll bars follow the app's scheme.
function applyColorScheme() {
  document.documentElement.style.colorScheme = colorSchemeOverride === 'auto' ? 'light dark' : colorSchemeOverride
}

applyColorScheme()

darkQuery.addEventListener('change', () => {
  if (colorSchemeOverride === 'auto') colorSchemeListeners.emit(currentColorScheme())
})

export class WebAppearance extends HybridObject implements Appearance {
  getColorScheme() {
    return currentColorScheme()
  }

  addOnColorSchemeChangedListener(listener: (colorScheme: ColorSchemeName) => void) {
    return colorSchemeListeners.add(listener)
  }

  setColorScheme(colorScheme: ColorSchemeOverride) {
    const previous = currentColorScheme()
    colorSchemeOverride = colorScheme
    applyColorScheme()
    const next = currentColorScheme()
    if (next !== previous) colorSchemeListeners.emit(next)
  }
}

export class WebKeyboard extends HybridObject implements Keyboard {
  static dismiss(options?: KeyboardDismissOptions) {
    const active = document.activeElement
    if (options?.keepFocus !== true && (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) active.blur()
    return Promise.resolve()
  }
}

export class WebFonts extends HybridObject implements Fonts {
  static registerFont(name: string, data: ArrayBuffer) {
    registerFont(name, data)
  }
}
