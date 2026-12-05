import { Listeners } from 'nitro-ui-web'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { NavigationStack } from '../src/specs/NavigationStack.nitro'
import { addBackTarget, goBackFrom, scheduleBackSync } from './back'
import { placeScreen, WebNavigationScreen, WebScreenContainer } from './screen'
import { ScreenStackView } from './ScreenStackView'
import { WebSheet } from './Sheet'

/** Shows card screens in a navigation stack and modal screens in sheets over the window. */
export class WebNavigationStack extends WebScreenContainer implements NavigationStack {
  readonly #view = new ScreenStackView()
  readonly #popListeners = new Listeners<[number]>()
  #screens: WebNavigationScreen[] = []
  // Screens the user closed, at the end of the list, that React hasn't removed yet. A change from React shows them again, as on iOS.
  #popped = 0
  #sheets: WebSheet[] = []
  #isClosingSheets = false

  constructor() {
    super()
    this.element.append(this.#view.element)
    this.#view.onBack = () => this.#pop(1)
    addBackTarget(this)
  }

  canGoBack() {
    return this.#visible().length > 1
  }

  goBack() {
    goBackFrom(this.#visible().at(-1), () => this.#pop(1))
  }

  attachTo(_parent: ViewController) {
    this.#update(false)
  }

  removeFromParent() {
    for (const sheet of this.#sheets) void sheet.close(false)
    this.#sheets = []
  }

  addOnPopListener(listener: (count: number) => void) {
    return this.#popListeners.add(listener)
  }

  override appendChild(child: View) {
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), undefined)
    this.#popped = 0
    this.#update(true)
  }

  override insertBefore(child: View, beforeChild: View) {
    const before = this.acceptChild(beforeChild)
    if ((before instanceof WebNavigationScreen) === false) throw new Error('A navigation container only accepts navigation screens.')
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), before)
    this.#popped = 0
    this.#update(true)
  }

  override removeChild(child: View) {
    const screen = this.acceptChild(child)
    if ((screen instanceof WebNavigationScreen) === false || this.releaseScreen(screen) === false) return
    this.#screens = this.#screens.filter((other) => other !== screen)
    this.#popped = Math.max(0, this.#popped - 1)
    this.#update(true)
  }

  screenChanged(_screen: WebNavigationScreen) {
    this.#update(true)
    for (const sheet of this.#sheets) sheet.refresh()
  }

  protected override frameChanged() {
    this.#view.setBounds(this.frame.width, this.frame.height, this.safeAreaInsets.top)
  }

  #visible() {
    return this.#screens.slice(0, this.#screens.length - this.#popped)
  }

  #update(animated: boolean) {
    const visible = this.#visible()
    // The first screen is always a card, so a sheet always has a screen to cover.
    const first = visible[0]
    const cards = visible.filter((screen) => screen === first || screen.presentation === 'card')
    this.#view.setScreens(cards, animated)
    this.#updateSheets(visible.filter((screen) => screen !== first && screen.presentation === 'modal'), animated)
    scheduleBackSync()
  }

  #updateSheets(modals: readonly WebNavigationScreen[], animated: boolean) {
    // Changes that come in while sheets close run once they're closed.
    if (this.#isClosingSheets) return
    let kept = 0
    for (const sheet of this.#sheets) {
      if (sheet.screen !== modals[kept]) break
      kept++
    }
    const closing = this.#sheets.slice(kept).reverse()
    this.#sheets = this.#sheets.slice(0, kept)
    if (closing.length > 0) {
      this.#isClosingSheets = true
      Promise.all(closing.map((sheet) => sheet.close(animated))).finally(() => {
        this.#isClosingSheets = false
        this.#update(animated)
      })
      return
    }
    const host = this.element.closest('.nitro-window') ?? this.element
    if ((host instanceof HTMLElement) === false) return
    const added = modals.slice(kept)
    for (const screen of added) {
      const sheet = new WebSheet(screen, this)
      sheet.onDismiss = () => this.#dismiss(sheet)
      sheet.open(host, animated && screen === added.at(-1))
      this.#sheets.push(sheet)
    }
  }

  #dismiss(sheet: WebSheet) {
    const visible = this.#visible()
    const position = visible.indexOf(sheet.screen)
    if (position === -1) return
    this.#pop(visible.length - position)
  }

  #pop(count: number) {
    if (count <= 0 || this.#visible().length <= 1) return
    this.#popped += count
    this.#update(true)
    this.#popListeners.emit(count)
  }
}
