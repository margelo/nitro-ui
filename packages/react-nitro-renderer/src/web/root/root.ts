import 'react-nitro-runtime'
import { WebHybridObject } from 'react-nitro-core/web'
import type { Application as ApplicationSpec } from '../../specs/Application.nitro'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import type { ListenerSubscription } from '../../specs/ListenerSubscription'
import type { Screen as ScreenSpec } from '../../specs/Screen.nitro'
import type { Size } from '../../specs/Size'
import type { ModifierKey, ViewController as ViewControllerSpec } from '../../specs/ViewController.nitro'
import type { Window as WindowSpec } from '../../specs/Window.nitro'
import type { WindowScene as WindowSceneSpec } from '../../specs/WindowScene.nitro'
import { reportCallbackError } from '../gestures/GestureRecognizer'
import { TextInput } from '../hybrids/TextInput'
import { ContainerView } from '../hybrids/views'
import type { WebView } from '../hybrids/WebView'
import { subscribeToWindowSafeArea } from '../safeArea'
import { installStyleSheet } from '../styleSheet'

/** Older browsers and some test environments have no visual viewport. */
function visualViewport(): VisualViewport | undefined {
  return typeof window === 'undefined' ? undefined : window.visualViewport ?? undefined
}

function notify<Value>(listeners: Set<(value: Value) => void>, value: Value): void {
  for (const listener of [...listeners]) {
    try {
      listener(value)
    } catch (error) {
      reportCallbackError(error)
    }
  }
}

class RootView extends ContainerView {
  override get hostClassName(): string {
    return 'rn rn-root'
  }
}

const presentationDuration = 350

interface KeyboardLayoutMap {
  get(code: string): unknown
}

function isKeyboardLayoutMap(value: unknown): value is KeyboardLayoutMap {
  return typeof value === 'object' && value !== null && 'get' in value && typeof value.get === 'function'
}

/** The characters of the user's keyboard layout without modifiers, where the browser exposes them. */
let layoutMap: KeyboardLayoutMap | undefined
let layoutMapRequested = false

function requestLayoutMap(): void {
  if (layoutMapRequested || typeof navigator === 'undefined') return
  layoutMapRequested = true
  const keyboard: unknown = Reflect.get(navigator, 'keyboard')
  if (typeof keyboard !== 'object' || keyboard === null) return
  const getLayoutMap: unknown = Reflect.get(keyboard, 'getLayoutMap')
  if (typeof getLayoutMap !== 'function') return
  const load = () => {
    Promise.resolve(Reflect.apply(getLayoutMap, keyboard, [])).then((map: unknown) => {
      if (isKeyboardLayoutMap(map)) layoutMap = map
    }, () => {})
  }
  load()
  window.addEventListener('focus', load)
}

function isPrintableAscii(character: string): boolean {
  return /^[\x20-\x7e]$/.test(character)
}

/** The unshifted US character of each printable key that is not a letter or digit. */
const usPunctuation = new Map([
  ['Minus', '-'], ['Equal', '='], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\'], ['Semicolon', ';'],
  ['Quote', "'"], ['Backquote', '`'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['Space', ' '],
])

/**
 * The key a command matches: the character the layout produced, so shortcuts follow AZERTY or Dvorak. When Option or
 * a dead key changed the character, or the layout is not Latin, the layout's unmodified character for that key is
 * used, falling back to the US key, like UIKit's `charactersIgnoringModifiers`. Digits always match the number row,
 * as on macOS.
 */
function pressedKey(event: KeyboardEvent): string {
  const key = event.key.toLowerCase()
  const digit = /^Digit([0-9])$/.exec(event.code)?.[1]
  if (digit !== undefined) return digit
  const us = /^Key([A-Z])$/.exec(event.code)?.[1]?.toLowerCase() ?? usPunctuation.get(event.code)
  if (us === undefined) return key
  const unmodified = layoutMap?.get(event.code)
  const fallback = typeof unmodified === 'string' && isPrintableAscii(unmodified) ? unmodified.toLowerCase() : us
  if (key.length !== 1 || isPrintableAscii(key) === false || event.altKey) return fallback
  return key
}

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
}

export class ViewController extends WebHybridObject implements ViewControllerSpec {
  readonly view: WebView
  #sizeListeners = new Set<(size: Size) => void>()
  #insetListeners = new Set<(insets: EdgeInsets) => void>()
  #observer: ResizeObserver | undefined
  #removeSafeAreaListener: (() => void) | undefined
  #size: Size | undefined
  #insets: EdgeInsets | undefined
  #presented: ViewController | undefined
  #presenter: ViewController | undefined
  #keyboardListeners = new Set<(inset: number) => void>()
  #keyboardInset = 0
  #removeKeyboardListener: (() => void) | undefined

  constructor(view?: WebView) {
    super()
    this.view = view ?? new RootView()
  }

  #observe(): void {
    if (this.#observer !== undefined) return
    const element = this.view.element
    this.#size = { width: element.offsetWidth, height: element.offsetHeight }
    this.#insets = this.view.safeAreaInsets
    this.#observer = new ResizeObserver(() => this.#check())
    this.#observer.observe(element)
    this.#removeSafeAreaListener = subscribeToWindowSafeArea(() => this.#check())
  }

  #release(): void {
    if (this.#sizeListeners.size > 0 || this.#insetListeners.size > 0) return
    this.#observer?.disconnect()
    this.#observer = undefined
    this.#removeSafeAreaListener?.()
    this.#removeSafeAreaListener = undefined
  }

  #check(): void {
    const element = this.view.element
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const previous = this.#size
    if (previous === undefined || previous.width !== size.width || previous.height !== size.height) {
      this.#size = size
      notify(this.#sizeListeners, size)
    }
    const insets = this.view.safeAreaInsets
    const previousInsets = this.#insets
    if (previousInsets === undefined || previousInsets.top !== insets.top || previousInsets.right !== insets.right ||
        previousInsets.bottom !== insets.bottom || previousInsets.left !== insets.left) {
      this.#insets = insets
      notify(this.#insetListeners, insets)
    }
  }

  addOnSafeAreaInsetsChangedListener(listener: (insets: EdgeInsets) => void): ListenerSubscription {
    this.#insetListeners.add(listener)
    this.#observe()
    return {
      remove: () => {
        this.#insetListeners.delete(listener)
        this.#release()
      },
    }
  }

  /**
   * The part of this view below the visible viewport, which a docked software keyboard covers in browsers that do
   * not resize the page for it, less the bottom safe area. Pinch zoom also shrinks the visible viewport, so a
   * zoomed page reports no inset.
   */
  get keyboardInset(): number {
    // While subscribed, the viewport listener keeps the value current, so reads do not force layout.
    if (this.#removeKeyboardListener !== undefined) return this.#keyboardInset
    return this.#measureKeyboardInset()
  }

  #measureKeyboardInset(): number {
    const viewport = visualViewport()
    if (viewport === undefined || Math.abs(viewport.scale - 1) > 0.01) return 0
    const bottom = this.view.element.getBoundingClientRect().bottom
    const covered = bottom - (viewport.offsetTop + viewport.height)
    return Math.max(0, Math.round(covered - this.view.safeAreaInsets.bottom))
  }

  addOnKeyboardInsetChangedListener(listener: (inset: number) => void): ListenerSubscription {
    this.#keyboardListeners.add(listener)
    const viewport = visualViewport()
    if (this.#removeKeyboardListener === undefined && viewport !== undefined) {
      this.#keyboardInset = this.#measureKeyboardInset()
      const check = () => {
        const inset = this.#measureKeyboardInset()
        if (inset === this.#keyboardInset) return
        this.#keyboardInset = inset
        notify(this.#keyboardListeners, inset)
      }
      viewport.addEventListener('resize', check)
      viewport.addEventListener('scroll', check)
      this.#removeKeyboardListener = () => {
        viewport.removeEventListener('resize', check)
        viewport.removeEventListener('scroll', check)
      }
    }
    return {
      remove: () => {
        this.#keyboardListeners.delete(listener)
        if (this.#keyboardListeners.size > 0) return
        this.#removeKeyboardListener?.()
        this.#removeKeyboardListener = undefined
      },
    }
  }

  addOnSizeChangedListener(listener: (size: Size) => void): ListenerSubscription {
    this.#sizeListeners.add(listener)
    this.#observe()
    return {
      remove: () => {
        this.#sizeListeners.delete(listener)
        this.#release()
      },
    }
  }

  present(other: ViewControllerSpec, animated: boolean, completion: () => void): void {
    if (other instanceof ViewController === false) throw new TypeError('Expected a view controller created on the web.')
    if (this.#presented !== undefined) throw new Error('This view controller is already presenting another view controller.')
    const host = this.view.element.closest('.rn-window') ?? document.body
    const element = other.view.element
    element.classList.add('rn-root')
    element.style.zIndex = '1'
    host.append(element)
    this.#presented = other
    other.#presenter = this
    if (animated === false || typeof element.animate !== 'function') {
      completion()
      return
    }
    const animation = element.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], {
      duration: presentationDuration,
      easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    })
    animation.finished.then(completion, completion)
  }

  dismiss(animated: boolean, completion: () => void): void {
    const presented = this.#presented ?? this
    const presenter = presented.#presenter
    if (presenter === undefined) {
      completion()
      return
    }
    presenter.#presented = undefined
    presented.#presenter = undefined
    const element = presented.view.element
    const finish = () => {
      element.remove()
      completion()
    }
    if (animated === false || typeof element.animate !== 'function') {
      finish()
      return
    }
    const animation = element.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], {
      duration: presentationDuration,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
    })
    animation.finished.then(finish, finish)
  }

  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription {
    requestLayoutMap()
    const wanted = new Set(modifiers)
    const expected = key.toLowerCase()
    const listener = (event: KeyboardEvent) => {
      if (pressedKey(event) !== expected) return
      if (event.metaKey !== wanted.has('command') || event.altKey !== wanted.has('alternate') ||
          event.ctrlKey !== wanted.has('control') || event.shiftKey !== wanted.has('shift')) return
      if (this.view.element.isConnected === false) return
      const commandModifier = event.metaKey || event.ctrlKey || event.altKey
      if (commandModifier === false && isEditable(event.target)) return
      event.preventDefault()
      try {
        onPress()
      } catch (error) {
        reportCallbackError(error)
      }
    }
    window.addEventListener('keydown', listener)
    return { remove: () => window.removeEventListener('keydown', listener) }
  }
}

export class Screen extends WebHybridObject implements ScreenSpec {
  get size(): Size {
    return { width: window.screen.width, height: window.screen.height }
  }

  get displayScale(): number {
    return window.devicePixelRatio
  }

  get brightness(): number {
    return 1
  }
}

export class WindowScene extends WebHybridObject implements WindowSceneSpec {
  readonly windows: WindowSpec[] = []
}

function windowContainer(): HTMLElement {
  const existing = document.getElementById('root')
  if (existing !== null) return existing
  const element = document.createElement('div')
  element.id = 'root'
  document.body.append(element)
  return element
}

export class Window extends WebHybridObject implements WindowSpec {
  readonly screen: ScreenSpec = new Screen()
  readonly #element: HTMLElement
  #splash: HTMLElement | undefined

  constructor(scene: WindowSceneSpec, rootViewController: ViewControllerSpec) {
    super()
    if (rootViewController instanceof ViewController === false) throw new TypeError('Expected a view controller created on the web.')
    installStyleSheet()
    const container = windowContainer()
    container.classList.add('rn-window')
    container.replaceChildren(rootViewController.view.element)
    this.#element = container
    if (scene instanceof WindowScene) scene.windows.push(this)
  }

  makeKeyAndVisible(): void {}

  showSplashScreen(_resourceName: string): void {
    if (this.#splash !== undefined) return
    const splash = document.createElement('div')
    splash.className = 'rn-root'
    splash.style.cssText = 'z-index:2147483647;background:Canvas'
    this.#element.append(splash)
    this.#splash = splash
  }

  hideSplashScreen(): void {
    const splash = this.#splash
    this.#splash = undefined
    splash?.remove()
  }
}

export class Application extends WebHybridObject {
  static readonly supportsShadows = true

  static createView(): ContainerView {
    return new ContainerView()
  }

  static createTextInput(multiline: boolean): TextInput {
    return new TextInput(multiline)
  }

  static registerRoot(onSceneCreated: (scene: WindowSceneSpec) => WindowSpec): void {
    const start = () => {
      installStyleSheet()
      onSceneCreated(new WindowScene())
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
    else start()
  }

  static reloadRuntime(): void {
    location.reload()
  }
}

Application satisfies Omit<typeof ApplicationSpec, 'prototype'>
