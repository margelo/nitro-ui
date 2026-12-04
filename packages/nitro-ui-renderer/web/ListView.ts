import { cssColor, layout, reportUIError } from 'nitro-ui-web'
import type { EdgeInsets } from '../src/specs/EdgeInsets'
import type { Frame } from '../src/specs/Frame'
import type { ListItemDescriptor, ListView } from '../src/specs/ListView.nitro'
import type { View } from '../src/specs/View.nitro'
import { addLayoutRoot } from './relayout'
import { zeroInsets } from './safeArea'
import { WebContainerView, WebView } from './View'

type CellRenderer = (cellId: number, container: View, itemId: string, index: number) => void

interface Cell {
  readonly id: number
  readonly type: string
  readonly slot: HTMLDivElement
  readonly container: WebContainerView
  item: ListItemDescriptor | undefined
  index: number
}

type Update =
  | { kind: 'snapshot'; items: ListItemDescriptor[]; renderer: CellRenderer; onApplied: () => void }
  | { kind: 'clear' }

const defaultEstimatedItemSize = 44
const refreshThreshold = 64
const refreshIndicatorSize = 48

function validateItems(items: readonly ListItemDescriptor[]) {
  const ids = new Set<string>()
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`List snapshot contains the item ${item.id} more than once.`)
    ids.add(item.id)
    for (const size of [item.width, item.height]) {
      if (size !== undefined && (Number.isFinite(size) === false || size < 0)) {
        throw new RangeError(`List item ${item.id} has an invalid size ${size}.`)
      }
    }
  }
}

/** A virtualized list. Cells are container views the list positions along the scroll axis and recycles by item type. */
export class WebListView extends WebView implements ListView {
  readonly #queueMicrotask: (apply: () => void) => void
  readonly #scroller = document.createElement('div')
  readonly #spacer = document.createElement('div')
  #horizontal = false
  #estimatedItemSize = defaultEstimatedItemSize
  #padding: EdgeInsets = zeroInsets
  #items: ListItemDescriptor[] = []
  #sizes = new Map<string, number>()
  #offsets: number[] = [0]
  #renderer: CellRenderer | undefined
  #pending: Update | undefined
  #isApplyScheduled = false
  #cells = new Map<string, Cell>()
  #pool = new Map<string, Cell[]>()
  #nextCellId = 0
  #binding: Cell | undefined
  #anchor: { id: string; alignment: number } | undefined
  #showsVertical = true
  #showsHorizontal = true
  #refresh: { onRefresh: () => void; refreshing: boolean; offset: number; tint: number | undefined } | undefined
  #indicator: HTMLDivElement | undefined
  #pull = 0
  #touchStart: number | undefined

  constructor(queueMicrotask: (apply: () => void) => void) {
    super()
    // The browser's own queueMicrotask throws when called as a method of another object.
    this.#queueMicrotask = (apply) => { queueMicrotask(apply) }
    this.#scroller.className = 'nitro-scroll'
    this.#scroller.style.cssText = 'position:absolute;inset:0;border-radius:inherit;'
    this.#spacer.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;'
    this.#scroller.append(this.#spacer)
    this.element.append(this.#scroller)
    this.#scroller.addEventListener('scroll', () => this.#reflow(), { passive: true })
    const clearAnchor = () => {
      this.#anchor = undefined
    }
    this.#scroller.addEventListener('wheel', clearAnchor, { passive: true })
    this.#scroller.addEventListener('pointerdown', clearAnchor, { passive: true })
    this.#scroller.addEventListener('keydown', clearAnchor)
    this.#scroller.addEventListener('touchstart', this.#onTouchStart, { passive: true })
    this.#scroller.addEventListener('touchmove', this.#onTouchMove, { passive: true })
    this.#scroller.addEventListener('touchend', this.#onTouchEnd)
    this.#scroller.addEventListener('touchcancel', this.#onTouchEnd)
    addLayoutRoot(this)
  }

  protected override acceptChild(_child: View): never {
    throw new Error('WebListView does not support children!')
  }

  get showsVerticalScrollIndicator() {
    return this.#showsVertical
  }

  set showsVerticalScrollIndicator(value: boolean) {
    this.#showsVertical = value
    this.#updateIndicators()
  }

  get showsHorizontalScrollIndicator() {
    return this.#showsHorizontal
  }

  set showsHorizontalScrollIndicator(value: boolean) {
    this.#showsHorizontal = value
    this.#updateIndicators()
  }

  #updateIndicators() {
    const shows = this.#horizontal ? this.#showsHorizontal : this.#showsVertical
    this.#scroller.classList.toggle('nitro-hidden-scrollbars', shows === false)
  }

  setHorizontal(horizontal: boolean) {
    this.#horizontal = horizontal
    this.#scroller.style.overflowX = horizontal ? 'auto' : 'hidden'
    this.#scroller.style.overflowY = horizontal ? 'hidden' : 'auto'
    this.#updateIndicators()
  }

  setRefreshControl(onRefresh: () => void, refreshing: boolean, offset: number, tint: number | undefined) {
    if (this.#horizontal) return
    if (Number.isFinite(offset) === false) throw new RangeError('List refresh indicator offset must be finite.')
    if (tint !== undefined) cssColor(tint)
    this.#refresh = { onRefresh: onRefresh, refreshing: refreshing, offset: offset, tint: tint }
    this.#updateRefreshIndicator()
  }

  clearRefreshControl() {
    this.#refresh = undefined
    this.#pull = 0
    this.#updateRefreshIndicator()
  }

  setEstimatedItemSize(size: number | undefined) {
    const estimate = size ?? defaultEstimatedItemSize
    if (estimate === this.#estimatedItemSize) return
    this.#estimatedItemSize = estimate
    this.#scheduleApply()
  }

  setAnchorItemId(id: string | undefined, alignment?: number) {
    this.#anchor = id === undefined ? undefined : { id: id, alignment: alignment ?? 0 }
    this.#scheduleApply()
  }

  setContentPadding(padding: EdgeInsets) {
    const edges = [padding.top, padding.right, padding.bottom, padding.left]
    if (edges.every((edge) => Number.isFinite(edge) && edge >= 0) === false) {
      throw new RangeError('List contentPadding edges must be finite and non-negative.')
    }
    const current = this.#padding
    if (current.top === padding.top && current.right === padding.right && current.bottom === padding.bottom && current.left === padding.left) return
    this.#padding = { top: padding.top, right: padding.right, bottom: padding.bottom, left: padding.left }
    this.#scheduleApply()
  }

  applySnapshot(items: ListItemDescriptor[], _animated: boolean, renderer: CellRenderer, onApplied: () => void) {
    validateItems(items)
    this.#pending = { kind: 'snapshot', items: items, renderer: renderer, onApplied: onApplied }
    this.#scheduleApply()
  }

  clearDataSource() {
    this.#renderer = undefined
    this.#anchor = undefined
    this.#pending = { kind: 'clear' }
    this.#scheduleApply()
  }

  protected override frameChanged(previous: Frame) {
    const frame = this.frame
    if (frame.width !== previous.width || frame.height !== previous.height) this.#scheduleApply()
  }

  relayout() {
    for (const cell of this.#cells.values()) this.#solve(cell)
    this.#reflow()
  }

  override dispose() {
    this.#renderer = undefined
    this.#pending = undefined
  }

  #scheduleApply() {
    if (this.#isApplyScheduled) return
    this.#isApplyScheduled = true
    // Applying during the list's first layout would render cells in the middle of React's commit.
    this.#queueMicrotask(() => {
      this.#isApplyScheduled = false
      this.#apply()
    })
  }

  get #crossAxisSize() {
    const frame = this.frame
    const padding = this.#padding
    const size = this.#horizontal ? frame.height - padding.top - padding.bottom : frame.width - padding.left - padding.right
    return Math.max(0, size)
  }

  #apply() {
    const update = this.#pending
    this.#pending = undefined
    let onApplied: (() => void) | undefined
    if (update?.kind === 'clear') {
      for (const cell of [...this.#cells.values()]) this.#release(cell)
      this.#items = []
      this.#sizes.clear()
    } else if (update?.kind === 'snapshot') {
      const previous = new Map(this.#items.map((item) => [item.id, item]))
      this.#items = update.items
      this.#renderer = update.renderer
      onApplied = update.onApplied
      const retained = new Set(update.items.map((item) => item.id))
      for (const id of this.#sizes.keys()) {
        if (retained.has(id) === false) this.#sizes.delete(id)
      }
      for (const [index, item] of update.items.entries()) {
        const old = previous.get(item.id)
        const cell = this.#cells.get(item.id)
        if (cell === undefined) continue
        if (old === undefined || old.version !== item.version || old.type !== item.type || old.width !== item.width || old.height !== item.height || cell.index !== index) {
          if (old?.type !== item.type) {
            this.#release(cell)
          } else {
            this.#bind(cell, item, index)
          }
        }
      }
      for (const cell of [...this.#cells.values()]) {
        if (cell.item !== undefined && retained.has(cell.item.id) === false) this.#release(cell)
      }
    }
    // A changed cross axis changes every cell's constraints.
    for (const cell of this.#cells.values()) {
      if (cell.item !== undefined) this.#constrain(cell, cell.item)
    }
    this.relayout()
    if (onApplied === undefined) return
    try {
      onApplied()
    } catch (error) {
      reportUIError(error)
    }
  }

  #itemSize(item: ListItemDescriptor) {
    const fixed = this.#horizontal ? item.width : item.height
    if (fixed !== undefined) return fixed
    return this.#sizes.get(item.id) ?? this.#estimatedItemSize
  }

  #computeOffsets() {
    const offsets = [0]
    let total = 0
    for (const item of this.#items) {
      total += this.#itemSize(item)
      offsets.push(total)
    }
    this.#offsets = offsets
    return total
  }

  get #scrollPosition() {
    return this.#horizontal ? this.#scroller.scrollLeft : this.#scroller.scrollTop
  }

  set #scrollPosition(value: number) {
    if (this.#horizontal) {
      this.#scroller.scrollLeft = value
    } else {
      this.#scroller.scrollTop = value
    }
  }

  get #leadingPadding() {
    const refreshing = this.#refresh?.refreshing === true ? refreshIndicatorSize : 0
    return (this.#horizontal ? this.#padding.left : this.#padding.top) + refreshing + this.#pull
  }

  /** Binds the cells near the viewport, measures them, and positions every bound cell. */
  #reflow() {
    const frame = this.frame
    const viewport = this.#horizontal ? frame.width : frame.height
    if (viewport <= 0 || this.#renderer === undefined) {
      this.#computeOffsets()
      this.#position()
      return
    }
    const anchorBefore = this.#visibleAnchor()
    for (let pass = 0; pass < 3; pass += 1) {
      this.#computeOffsets()
      const leading = this.#leadingPadding
      const start = this.#scrollPosition - leading - viewport
      const end = this.#scrollPosition - leading + viewport * 2
      const visible = new Set<string>()
      let changed = false
      for (const [index, item] of this.#items.entries()) {
        const itemStart = this.#offsets[index] ?? 0
        const itemEnd = this.#offsets[index + 1] ?? itemStart
        if (itemEnd < start || itemStart > end) continue
        visible.add(item.id)
        if (this.#cells.has(item.id)) continue
        const cell = this.#dequeue(item.type)
        this.#constrain(cell, item)
        this.#bind(cell, item, index)
        changed = true
      }
      for (const cell of [...this.#cells.values()]) {
        if (cell.item !== undefined && visible.has(cell.item.id) === false) this.#release(cell)
      }
      if (changed === false) break
    }
    this.#computeOffsets()
    this.#position()
    this.#restoreAnchor(anchorBefore)
  }

  /** The first visible item and its distance from the viewport edge, to keep it still when cells above resize. */
  #visibleAnchor(): { id: string; offset: number } | undefined {
    const position = this.#scrollPosition - this.#leadingPadding
    if (position <= 0) return undefined
    for (const [index, item] of this.#items.entries()) {
      const end = this.#offsets[index + 1] ?? 0
      if (end > position) return { id: item.id, offset: (this.#offsets[index] ?? 0) - position }
    }
    return undefined
  }

  #restoreAnchor(before: { id: string; offset: number } | undefined) {
    const anchor = this.#anchor
    const frame = this.frame
    const viewport = this.#horizontal ? frame.width : frame.height
    if (anchor !== undefined) {
      const index = this.#items.findIndex((item) => item.id === anchor.id)
      if (index < 0) return
      const item = this.#items[index]
      if (item === undefined) return
      const padding = this.#horizontal ? this.#padding.left + this.#padding.right : this.#padding.top + this.#padding.bottom
      const shift = (viewport - padding - this.#itemSize(item)) * anchor.alignment
      const extent = (this.#offsets.at(-1) ?? 0) + padding - viewport
      const desired = (this.#offsets[index] ?? 0) - shift
      this.#scrollPosition = Math.min(Math.max(0, extent), Math.max(0, desired))
      return
    }
    if (before === undefined) return
    const index = this.#items.findIndex((item) => item.id === before.id)
    if (index < 0) return
    const target = (this.#offsets[index] ?? 0) - before.offset + this.#leadingPadding
    if (Math.abs(target - this.#scrollPosition) >= 1) this.#scrollPosition = target
  }

  #position() {
    const padding = this.#padding
    const total = this.#offsets.at(-1) ?? 0
    const leading = this.#leadingPadding
    const crossLeading = this.#horizontal ? padding.top : padding.left
    if (this.#horizontal) {
      this.#spacer.style.width = `${leading + total + padding.right}px`
      this.#spacer.style.height = '1px'
    } else {
      this.#spacer.style.width = '1px'
      this.#spacer.style.height = `${leading + total + padding.bottom}px`
    }
    for (const cell of this.#cells.values()) {
      if (cell.item === undefined) continue
      const offset = leading + (this.#offsets[cell.index] ?? 0)
      const x = this.#horizontal ? offset : crossLeading
      const y = this.#horizontal ? crossLeading : offset
      cell.slot.style.transform = `translate(${x}px, ${y}px)`
    }
  }

  #dequeue(type: string): Cell {
    const pooled = this.#pool.get(type)?.pop()
    if (pooled !== undefined) {
      pooled.slot.style.display = ''
      return pooled
    }
    const slot = document.createElement('div')
    slot.style.cssText = 'position:absolute;left:0;top:0;'
    const container = new WebContainerView()
    slot.append(container.element)
    this.#scroller.append(slot)
    const cell: Cell = { id: this.#nextCellId, type: type, slot: slot, container: container, item: undefined, index: 0 }
    this.#nextCellId += 1
    container.onFrameChanged = (frame, previous) => this.#cellFrameChanged(cell, frame, previous)
    return cell
  }

  #release(cell: Cell) {
    if (cell.item !== undefined) this.#cells.delete(cell.item.id)
    cell.item = undefined
    cell.slot.style.display = 'none'
    let pool = this.#pool.get(cell.type)
    if (pool === undefined) {
      pool = []
      this.#pool.set(cell.type, pool)
    }
    pool.push(cell)
  }

  #constrain(cell: Cell, item: ListItemDescriptor) {
    let width = item.width
    let height = item.height
    if (this.#horizontal) {
      height = height ?? this.#crossAxisSize
    } else {
      width = width ?? this.#crossAxisSize
    }
    layout.setWidth(cell.container.layoutNodePtr, width ?? Number.NaN)
    layout.setHeight(cell.container.layoutNodePtr, height ?? Number.NaN)
  }

  #bind(cell: Cell, item: ListItemDescriptor, index: number) {
    if (cell.item !== undefined && cell.item.id !== item.id) this.#cells.delete(cell.item.id)
    cell.item = item
    cell.index = index
    this.#cells.set(item.id, cell)
    const renderer = this.#renderer
    if (renderer === undefined) return
    this.#binding = cell
    try {
      renderer(cell.id, cell.container, item.id, index)
      // React committed the cell synchronously, so measure it now instead of waiting for the renderer's layout pass.
      this.#solve(cell)
    } catch (error) {
      reportUIError(error)
    } finally {
      this.#binding = undefined
    }
  }

  #solve(cell: Cell) {
    layout.solve(cell.container.layoutNodePtr, Number.NaN, Number.NaN)
    // A recycled cell whose new item keeps its old size gets no frame change, so read the solved size here.
    const item = cell.item
    if (item === undefined) return
    const frame = layout.frame(cell.container.layoutNodePtr)
    this.#sizes.set(item.id, this.#horizontal ? frame.width : frame.height)
  }

  #cellFrameChanged(cell: Cell, frame: Frame, previous: Frame) {
    const item = cell.item
    if (item === undefined) return
    const size = this.#horizontal ? frame.width : frame.height
    const previousSize = this.#horizontal ? previous.width : previous.height
    this.#sizes.set(item.id, size)
    if (this.#binding === cell || size === previousSize) return
    this.#scheduleApply()
  }

  #updateRefreshIndicator() {
    const refresh = this.#refresh
    if (refresh === undefined || (refresh.refreshing === false && this.#pull === 0)) {
      this.#indicator?.remove()
      this.#indicator = undefined
      this.#reflow()
      return
    }
    let indicator = this.#indicator
    if (indicator === undefined) {
      indicator = document.createElement('div')
      indicator.setAttribute('role', 'progressbar')
      indicator.style.cssText = 'position:absolute;left:50%;width:22px;height:22px;margin-left:-11px;border-radius:50%;' +
        'border:2.5px solid currentColor;border-right-color:transparent;box-sizing:border-box;pointer-events:none;'
      this.#scroller.append(indicator)
      this.#indicator = indicator
    }
    indicator.style.color = refresh.tint === undefined ? 'rgb(142 142 147)' : cssColor(refresh.tint)
    indicator.style.top = `${refresh.offset + 13}px`
    const progress = refresh.refreshing ? 1 : Math.min(1, this.#pull / refreshThreshold)
    indicator.style.opacity = String(progress)
    if (refresh.refreshing) {
      if (indicator.getAnimations().length === 0) {
        indicator.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 800, iterations: Number.POSITIVE_INFINITY })
      }
    } else {
      for (const animation of indicator.getAnimations()) animation.cancel()
      indicator.style.transform = `rotate(${progress * 270}deg)`
    }
    this.#reflow()
  }

  // Browsers have no pull-to-refresh for nested scroll views, so lists track the overscroll of touches themselves.
  #onTouchStart = (event: TouchEvent) => {
    const touch = event.touches.item(0)
    if (this.#refresh === undefined || touch === null || this.#scroller.scrollTop > 0) return
    this.#touchStart = touch.clientY
  }

  #onTouchMove = (event: TouchEvent) => {
    const start = this.#touchStart
    const touch = event.touches.item(0)
    if (start === undefined || touch === null || this.#refresh?.refreshing === true) return
    const pull = Math.max(0, (touch.clientY - start) / 2)
    if (pull === this.#pull) return
    this.#pull = pull
    this.#updateRefreshIndicator()
  }

  #onTouchEnd = () => {
    const refresh = this.#refresh
    const triggered = this.#pull >= refreshThreshold
    this.#touchStart = undefined
    this.#pull = 0
    this.#updateRefreshIndicator()
    if (refresh === undefined || triggered === false) return
    try {
      refresh.onRefresh()
    } catch (error) {
      reportUIError(error)
    }
  }
}
