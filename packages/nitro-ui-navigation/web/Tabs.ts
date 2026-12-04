import { Listeners, reportUIError } from 'nitro-ui-web'
import { WebImage, WebImageLoader } from 'nitro-ui-renderer/web'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { NavigationTabs } from '../src/specs/NavigationTabs.nitro'
import type { TabBarImage } from '../src/specs/NavigationScreen.nitro'
import { scheduleBackSync } from './back'
import { placeScreen, WebNavigationScreen, WebScreenContainer } from './screen'
import { hostElement, systemTint, tabBarHeight } from './styles'

const unselectedTint = 'rgb(142 142 147)'
const iconSize = 25

function drawIcon(canvas: HTMLCanvasElement, image: WebImage, color: string) {
  const ratio = globalThis.devicePixelRatio || 1
  canvas.width = Math.round(iconSize * ratio)
  canvas.height = Math.round(iconSize * ratio)
  const context = canvas.getContext('2d')
  if (context === null) return
  const scale = Math.min(iconSize / image.width, iconSize / image.height, 1)
  const width = image.width * scale * ratio
  const height = image.height * scale * ratio
  context.drawImage(image.source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
  // Tab icons are templates, drawn in the tab's tint like UIKit does.
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = color
  context.fillRect(0, 0, canvas.width, canvas.height)
}

class TabItem {
  readonly element = document.createElement('button')
  readonly #canvas = document.createElement('canvas')
  readonly #label = document.createElement('span')
  readonly #badge = hostElement('nitro-tab-badge')
  #source: TabBarImage | undefined
  #image: WebImage | undefined
  #color = unselectedTint

  constructor(onPress: () => void) {
    this.element.className = 'nitro-tab'
    this.element.setAttribute('role', 'tab')
    this.#canvas.setAttribute('aria-hidden', 'true')
    this.element.append(this.#canvas, this.#label, this.#badge)
    this.element.addEventListener('click', onPress)
  }

  update(screen: WebNavigationScreen, selected: boolean) {
    this.#color = selected ? (screen.headerTint ?? systemTint) : unselectedTint
    this.element.style.color = this.#color
    this.element.setAttribute('aria-selected', String(selected))
    this.#label.textContent = screen.title ?? ''
    this.#badge.textContent = screen.tabBarBadge ?? ''
    this.#badge.hidden = screen.tabBarBadge === undefined
    const source = screen.tabBarImage
    if (source !== this.#source) {
      this.#source = source
      this.#image = undefined
      if (source instanceof WebImage) {
        this.#image = source
      } else if (source instanceof WebImageLoader) {
        source.loadImage().then((image) => {
          if (this.#source !== source || (image instanceof WebImage) === false) return
          this.#image = image
          this.#draw()
        }, reportUIError)
      } else if (source !== undefined) {
        throw new Error('Expected a tab bar image created by the web renderer.')
      }
    }
    this.#draw()
  }

  #draw() {
    this.#canvas.hidden = this.#image === undefined
    if (this.#image !== undefined) drawIcon(this.#canvas, this.#image, this.#color)
  }
}

/** Shows the selected screen above a tab bar with an item for each screen. */
export class WebNavigationTabs extends WebScreenContainer implements NavigationTabs {
  readonly #content = hostElement()
  readonly #bar = hostElement('nitro-tab-bar')
  readonly #selectedListeners = new Listeners<[number]>()
  readonly #items = new Map<WebNavigationScreen, TabItem>()
  #screens: WebNavigationScreen[] = []
  #selectedIndex = 0

  constructor() {
    super()
    this.#bar.setAttribute('role', 'tablist')
    this.element.append(this.#content, this.#bar)
  }

  attachTo(_parent: ViewController) {}

  removeFromParent() {}

  get selectedIndex() {
    return this.#selectedIndex
  }

  set selectedIndex(index: number) {
    if (Number.isInteger(index) === false || index < 0) throw new Error(`Invalid tab index ${index}.`)
    this.#selectedIndex = index
    this.#update()
  }

  addOnTabSelectedListener(listener: (index: number) => void) {
    return this.#selectedListeners.add(listener)
  }

  override appendChild(child: View) {
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), undefined)
    this.#update()
  }

  override insertBefore(child: View, beforeChild: View) {
    const before = this.acceptChild(beforeChild)
    if ((before instanceof WebNavigationScreen) === false) throw new Error('A navigation container only accepts navigation screens.')
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), before)
    this.#update()
  }

  override removeChild(child: View) {
    const screen = this.acceptChild(child)
    if ((screen instanceof WebNavigationScreen) === false || this.releaseScreen(screen) === false) return
    this.#screens = this.#screens.filter((other) => other !== screen)
    if (screen.element.parentElement === this.#content) screen.element.remove()
    this.#items.get(screen)?.element.remove()
    this.#items.delete(screen)
    this.#update()
  }

  screenChanged(_screen: WebNavigationScreen) {
    this.#update()
  }

  protected override frameChanged() {
    this.#update()
  }

  #update() {
    // The selected tab decides which stack Back steps back in.
    scheduleBackSync()
    const selected = this.#screens[this.#selectedIndex]
    const bottomInset = this.safeAreaInsets.bottom
    const barHeight = tabBarHeight + bottomInset
    this.#bar.style.height = `${barHeight}px`
    this.#bar.style.paddingBottom = `${bottomInset}px`
    for (const screen of this.#screens) {
      if (screen.element.parentElement !== this.#content) this.#content.append(screen.element)
      screen.element.classList.toggle('nitro-nav-inactive', screen !== selected)
      screen.viewController.setEmbeddedFrame({ x: 0, y: 0, width: this.frame.width, height: Math.max(0, this.frame.height - barHeight) })
      let item = this.#items.get(screen)
      if (item === undefined) {
        item = new TabItem(() => this.#select(this.#screens.indexOf(screen)))
        this.#items.set(screen, item)
      }
      this.#bar.append(item.element)
      item.update(screen, screen === selected)
    }
  }

  #select(index: number) {
    if (index === -1) return
    if (index !== this.#selectedIndex) this.selectedIndex = index
    this.#selectedListeners.emit(index)
  }
}
