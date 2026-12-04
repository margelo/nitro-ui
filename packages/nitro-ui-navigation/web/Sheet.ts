import { windowSafeAreaInsets } from 'nitro-ui-renderer/web'
import { scheduleBackSync, setSheetOwner, type BackTarget } from './back'
import type { WebNavigationScreen } from './screen'
import { ScreenStackView } from './ScreenStackView'
import { headerHeight, hostElement, slideTiming } from './styles'

const maximumSheetWidth = 580
const defaultCornerRadius = 10
/** How far a pointer moves before a press on the sheet's top edge becomes a drag. */
const dragSlop = 4
/** How far ahead, in milliseconds, a release projects the drag's velocity to pick a detent. */
const releaseProjection = 150
const snapTiming: KeyframeAnimationOptions = { duration: 250, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

interface Drag {
  readonly pointerId: number
  readonly startY: number
  readonly startHeight: number
  height: number
  isDragging: boolean
  samples: { y: number; time: number }[]
}

/**
 * Shows a screen in a sheet over its host element. Tapping outside the sheet, pressing Escape,
 * or dragging the sheet's top edge below its lowest detent asks to dismiss it.
 */
export class WebSheet {
  readonly screen: WebNavigationScreen
  readonly #backdrop = hostElement('nitro-sheet-backdrop')
  readonly #panel = hostElement('nitro-sheet')
  readonly #grabber = hostElement('nitro-sheet-grabber')
  readonly #stack = new ScreenStackView()
  #host: HTMLElement | undefined
  #resizeObserver: ResizeObserver | undefined
  #detentIndex: number | undefined
  #drag: Drag | undefined
  #frameRequest: number | undefined
  /** Called when the user asks to dismiss the sheet. The owner closes it. */
  onDismiss: (() => void) | undefined

  constructor(screen: WebNavigationScreen, owner: BackTarget) {
    this.screen = screen
    setSheetOwner(this.#panel, owner)
    this.#stack.showsBack = false
    this.#stack.setScreens([screen], false)
    this.#panel.append(this.#stack.element, this.#grabber)
    this.#backdrop.addEventListener('click', () => this.onDismiss?.())
    this.#panel.addEventListener('pointerdown', this.#onPointerDown)
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || this.#host?.lastElementChild !== this.#panel) return
    event.preventDefault()
    this.onDismiss?.()
  }

  open(host: HTMLElement, animated: boolean) {
    this.#host = host
    host.append(this.#backdrop, this.#panel)
    this.#resizeObserver = new ResizeObserver(() => this.refresh())
    this.#resizeObserver.observe(host)
    globalThis.addEventListener('keydown', this.#onKeyDown)
    this.refresh()
    scheduleBackSync()
    if (animated === false) return
    this.#backdrop.animate([{ opacity: 0 }, { opacity: 1 }], slideTiming)
    this.#panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], slideTiming)
  }

  async close(animated: boolean) {
    this.#resizeObserver?.disconnect()
    globalThis.removeEventListener('keydown', this.#onKeyDown)
    this.#endDrag()
    this.#panel.classList.add('nitro-sheet-closing')
    scheduleBackSync()
    if (animated && this.#panel.isConnected) {
      const options = { ...slideTiming, fill: 'forwards' as const }
      const opacity = getComputedStyle(this.#backdrop).opacity
      this.#backdrop.animate([{ opacity: opacity }, { opacity: 0 }], options)
      await this.#panel.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], options).finished.catch(() => undefined)
    }
    this.#backdrop.remove()
    this.#panel.remove()
    this.#stack.clear()
    this.#host = undefined
  }

  /** The detent heights in pixels, from lowest to highest. */
  #detentHeights(host: HTMLElement): number[] {
    const top = Math.max(windowSafeAreaInsets().top, 20) + 10
    const available = host.clientHeight - top
    return this.screen.sheetDetents.map((detent) => Math.round(available * detent))
  }

  #currentDetentIndex(): number {
    const index = this.#detentIndex
    if (index !== undefined && index < this.screen.sheetDetents.length) return index
    return this.screen.initialSheetDetentIndex
  }

  refresh() {
    const host = this.#host
    if (host === undefined) return
    const screen = this.screen
    let height = this.#detentHeights(host)[this.#currentDetentIndex()] ?? 0
    const drag = this.#drag
    if (drag?.isDragging === true) height = drag.height
    const width = Math.min(host.clientWidth, maximumSheetWidth)
    const radius = screen.sheetCornerRadius ?? defaultCornerRadius
    const style = this.#panel.style
    style.width = `${width}px`
    style.left = `${(host.clientWidth - width) / 2}px`
    style.borderRadius = `${radius}px ${radius}px 0 0`
    this.#grabber.hidden = (screen.sheetGrabberVisible ?? false) === false
    this.#setHeight(height, width)
  }

  #setHeight(height: number, width: number) {
    this.#panel.style.height = `${height}px`
    this.#stack.setBounds(width, height, 0)
  }

  #onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || this.#drag !== undefined) return
    const rect = this.#panel.getBoundingClientRect()
    if (event.clientY - rect.top > headerHeight) return
    this.#drag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: rect.height,
      height: rect.height,
      isDragging: false,
      samples: [{ y: event.clientY, time: event.timeStamp }],
    }
    globalThis.addEventListener('pointermove', this.#onPointerMove)
    globalThis.addEventListener('pointerup', this.#onPointerUp)
    globalThis.addEventListener('pointercancel', this.#onPointerCancel)
  }

  #onPointerMove = (event: PointerEvent) => {
    const drag = this.#drag
    const host = this.#host
    if (drag === undefined || host === undefined || event.pointerId !== drag.pointerId) return
    const distance = drag.startY - event.clientY
    if (drag.isDragging === false) {
      if (Math.abs(distance) < dragSlop) return
      drag.isDragging = true
      this.#panel.classList.add('nitro-sheet-dragging')
      for (const animation of this.#panel.getAnimations()) animation.cancel()
      for (const animation of this.#backdrop.getAnimations()) animation.cancel()
    }
    const heights = this.#detentHeights(host)
    const highest = heights.at(-1) ?? 0
    let height = Math.max(0, drag.startHeight + distance)
    // Past the highest detent, the sheet follows the pointer at a fraction of its speed.
    if (height > highest) height = highest + (height - highest) * 0.15
    drag.height = height
    drag.samples.push({ y: event.clientY, time: event.timeStamp })
    drag.samples = drag.samples.filter((sample) => event.timeStamp - sample.time <= 100)
    if (this.#frameRequest !== undefined) return
    this.#frameRequest = requestAnimationFrame(() => {
      this.#frameRequest = undefined
      const current = this.#drag
      if (current === undefined || current.isDragging === false) return
      const lowest = heights[0] ?? 0
      if (lowest > 0) this.#backdrop.style.opacity = String(Math.min(1, current.height / lowest))
      this.#setHeight(current.height, this.#panel.clientWidth)
    })
  }

  #onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== this.#drag?.pointerId) return
    this.#release(true)
  }

  #onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId !== this.#drag?.pointerId) return
    this.#release(false)
  }

  /** Settles a drag at the detent nearest to where the release projects, or dismisses the sheet when dragged below its lowest detent. */
  #release(isReleased: boolean) {
    const drag = this.#drag
    const host = this.#host
    this.#endDrag()
    if (drag === undefined || host === undefined || drag.isDragging === false) return
    const first = drag.samples[0]
    const last = drag.samples.at(-1)
    let velocity = 0
    if (first !== undefined && last !== undefined && last.time > first.time) velocity = (first.y - last.y) / (last.time - first.time)
    const projected = drag.height + velocity * releaseProjection
    const heights = this.#detentHeights(host)
    const lowest = heights[0] ?? 0
    if (isReleased && projected < lowest / 2 && this.onDismiss !== undefined) {
      this.onDismiss()
      return
    }
    if (isReleased) {
      let nearest = 0
      for (const [index, height] of heights.entries()) {
        const distance = Math.abs(height - projected)
        const nearestDistance = Math.abs((heights[nearest] ?? 0) - projected)
        if (distance < nearestDistance) nearest = index
      }
      this.#detentIndex = nearest
    }
    const opacity = getComputedStyle(this.#backdrop).opacity
    this.#backdrop.style.opacity = ''
    this.refresh()
    const target = this.#panel.style.height
    this.#panel.animate([{ height: `${drag.height}px` }, { height: target }], snapTiming)
    this.#backdrop.animate([{ opacity: opacity }, { opacity: 1 }], snapTiming)
  }

  #endDrag() {
    globalThis.removeEventListener('pointermove', this.#onPointerMove)
    globalThis.removeEventListener('pointerup', this.#onPointerUp)
    globalThis.removeEventListener('pointercancel', this.#onPointerCancel)
    if (this.#frameRequest !== undefined) cancelAnimationFrame(this.#frameRequest)
    this.#frameRequest = undefined
    this.#drag = undefined
    this.#panel.classList.remove('nitro-sheet-dragging')
  }
}
