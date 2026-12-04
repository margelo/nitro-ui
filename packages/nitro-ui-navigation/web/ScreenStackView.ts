import type { WebNavigationScreen } from './screen'
import { headerHeight, hostElement, slideTiming, systemTint } from './styles'

function setActive(screen: WebNavigationScreen, active: boolean) {
  screen.element.classList.toggle('nitro-nav-inactive', active === false)
}

/**
 * Shows the top screen of a list under a navigation bar, sliding screens in and out as the list grows and shrinks.
 * Screens below the top keep their elements, hidden, so they keep their state.
 */
export class ScreenStackView {
  readonly element = hostElement()
  readonly #header = hostElement('nitro-nav-header')
  readonly #leading = hostElement('nitro-nav-leading')
  readonly #back = document.createElement('button')
  readonly #title = hostElement('nitro-nav-title')
  #screens: readonly WebNavigationScreen[] = []
  #accessory: HTMLElement | undefined
  #width = 0
  #height = 0
  #topInset = 0
  #transition = 0
  /** Called when the back button is pressed. */
  onBack: (() => void) | undefined
  /** Whether screens above the first show a back button. */
  showsBack = true
  /** When set, the first screen shows a back button with this title, for a stack that sits over another one. */
  rootBackTitle: string | undefined

  constructor() {
    this.#back.className = 'nitro-nav-button'
    this.#back.addEventListener('click', () => this.onBack?.())
    this.#leading.append(this.#back)
    this.#header.append(this.#leading, this.#title)
    this.element.append(this.#header)
  }

  get screens() {
    return this.#screens
  }

  get top(): WebNavigationScreen | undefined {
    return this.#screens.at(-1)
  }

  /** Shows a header button before the back button, such as a sidebar toggle. */
  setAccessory(accessory: HTMLElement | undefined) {
    if (accessory === this.#accessory) return
    this.#accessory?.remove()
    this.#accessory = accessory
    if (accessory !== undefined) this.#leading.prepend(accessory)
  }

  setBounds(width: number, height: number, topInset: number) {
    this.#width = width
    this.#height = height
    this.#topInset = topInset
    this.refresh()
  }

  setScreens(screens: readonly WebNavigationScreen[], animated: boolean) {
    const previous = this.#screens
    if (previous.length === screens.length && previous.every((screen, index) => screen === screens[index])) return
    const previousTop = previous.at(-1)
    this.#screens = [...screens]
    const top = this.#screens.at(-1)
    for (const screen of this.#screens) {
      if (screen.element.parentElement !== this.element) this.element.prepend(screen.element)
    }
    this.refresh()
    const generation = ++this.#transition
    let outgoing: WebNavigationScreen | undefined
    let direction: 'push' | 'pop' | undefined
    if (top !== previousTop && top !== undefined && previousTop !== undefined) {
      outgoing = previousTop
      if (this.#screens.includes(previousTop)) {
        direction = 'push'
      } else if (previous.includes(top)) {
        direction = 'pop'
      }
    }
    for (const screen of previous) {
      if (this.#screens.includes(screen) === false && screen !== outgoing && screen.element.parentElement === this.element) {
        screen.element.remove()
      }
    }
    for (const screen of this.#screens) {
      setActive(screen, screen === top)
      screen.element.style.zIndex = screen === top ? '1' : '0'
    }
    const finish = () => {
      if (generation !== this.#transition || outgoing === undefined) return
      if (this.#screens.includes(outgoing)) {
        setActive(outgoing, outgoing === this.top)
      } else if (outgoing.element.parentElement === this.element) {
        outgoing.element.remove()
      }
      outgoing.element.style.zIndex = outgoing === this.top ? '1' : '0'
    }
    if (outgoing === undefined || top === undefined || direction === undefined || animated === false || this.element.isConnected === false) {
      finish()
      return
    }
    setActive(outgoing, true)
    if (direction === 'push') {
      outgoing.element.animate([{ transform: 'none' }, { transform: 'translateX(-30%)' }], slideTiming)
      top.element.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], slideTiming).finished.then(finish, finish)
    } else {
      outgoing.element.style.zIndex = '2'
      top.element.animate([{ transform: 'translateX(-30%)' }, { transform: 'none' }], slideTiming)
      outgoing.element.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], slideTiming).finished.then(finish, finish)
    }
  }

  /** Updates the header and screen frames after a screen's options or the bounds change. */
  refresh() {
    const top = this.top
    const barHeight = headerHeight + this.#topInset
    this.#header.style.display = top?.headerShown === true ? '' : 'none'
    this.#header.style.height = `${barHeight}px`
    this.#title.textContent = top?.title ?? ''
    this.#header.style.color = top?.headerTint ?? ''
    this.#leading.style.color = top?.headerTint ?? systemTint
    let backTitle: string | undefined
    if (this.#screens.length > 1) {
      backTitle = this.#screens.at(-2)?.title ?? ''
    } else {
      backTitle = this.rootBackTitle
    }
    if (this.showsBack && backTitle !== undefined) {
      this.#back.hidden = false
      this.#back.textContent = `\u2039 ${backTitle === '' ? 'Back' : backTitle}`
    } else {
      this.#back.hidden = true
    }
    for (const screen of this.#screens) {
      let offset = 0
      if (screen.headerShown) offset = barHeight
      screen.viewController.setEmbeddedFrame({ x: 0, y: offset, width: this.#width, height: Math.max(0, this.#height - offset) })
    }
  }

  /** Removes every screen element this view placed. */
  clear() {
    this.#transition++
    for (const screen of this.#screens) {
      if (screen.element.parentElement === this.element) screen.element.remove()
    }
    this.#screens = []
  }
}
