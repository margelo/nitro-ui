import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { processColor } from '../../ColorValue'
import { listItemId, type ListDataSourceEntry, type ListDataSourceSnapshot, type ListItem } from '../../components/List/ListDataSource'
import type { ListProps, ListRenderers } from '../../types/ComponentProps'
import type { LayoutStyleProps } from '../../types/LayoutStyleProps'
import { colorToCss, viewCss, type CSS } from '../css'
import { adoptElement } from '../hybrids/registry'
import { ScrollView as ScrollViewHybrid } from '../hybrids/views'
import type { WebView } from '../hybrids/WebView'
import { scrollContainerCss } from '../components/ScrollView'
import { disabledAttribute, useHostView, withLayoutDefaults, withoutPointerEvents } from '../components/host'
import { assignSlots, ListLayout, type LayoutItem, type Slot } from './ListLayout'

export type { ListProps, ListRenderers }

function listView(element: HTMLElement): ScrollViewHybrid {
  return adoptElement(element, () => new ScrollViewHybrid(), (view: WebView) => view instanceof ScrollViewHybrid)
}

const defaultLayout: LayoutStyleProps = { flex: 1 }
const poolLimit = 8
const refreshHeight = 60
const refreshThreshold = 64
const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' '])

type AnchorRequest = { id: string | undefined; alignment: number; active: boolean }

function renderItem<Types, Type extends keyof Types & string>(
  renderers: ListRenderers<Types>,
  item: ListItem<Types, Type>,
  index: number,
) {
  const render = renderers[item.type]
  return render({ item: item, index: index })
}

function ListCell<Types>({ entry, index, renderers }: {
  entry: ListDataSourceEntry<Types>
  index: number
  renderers: ListRenderers<Types>
}): ReactNode {
  return useMemo(() => renderItem(renderers, entry.item, index), [entry, index, renderers])
}

/** A list inside a hidden screen has no layout, and measuring it would collapse every row. */
function isHidden(element: HTMLElement): boolean {
  return element.getClientRects().length === 0
}

function validatePadding(value: number | undefined): number {
  const padding = value ?? 0
  if (Number.isFinite(padding) === false || padding < 0) {
    throw new RangeError('List contentPadding edges must be finite and non-negative.')
  }
  return padding
}

/** A virtualized list driven by stable, typed data-source snapshots. Cells are recycled per item type. */
export function List<Types>(props: ListProps<Types>) {
  const estimate = props.estimatedItemSize
  if (estimate !== undefined && (Number.isFinite(estimate) === false || estimate <= 0)) {
    throw new RangeError('List estimatedItemSize must be a positive, finite number.')
  }
  const [instance, setInstance] = useState(() => ({ dataSource: props.dataSource, key: 0 }))
  if (instance.dataSource !== props.dataSource) {
    setInstance({ dataSource: props.dataSource, key: instance.key + 1 })
  }
  const axis = props.horizontal === true ? 'horizontal' : 'vertical'
  return <ListInstance {...props} key={`${instance.key}-${axis}`} />
}

interface RenderedCell<Types> {
  entry: ListDataSourceEntry<Types>
  index: number
}

function ListInstance<Types>(props: ListProps<Types>) {
  const { dataSource, renderers, horizontal = false, layout, style, refreshControl, gestureRecognizers, isUserInteractionEnabled } = props
  const padding = props.contentPadding
  const padTop = validatePadding(padding?.top)
  const padRight = validatePadding(padding?.right)
  const padBottom = validatePadding(padding?.bottom)
  const padLeft = validatePadding(padding?.left)
  const refreshOffset = refreshControl?.progressViewOffset ?? 0
  if (Number.isFinite(refreshOffset) === false) {
    throw new RangeError('List refreshControl progressViewOffset must be finite.')
  }
  const padStart = horizontal ? padLeft : padTop
  const padEnd = horizontal ? padRight : padBottom

  const anchorItem = props.anchorItem
  const anchorAlignment = anchorItem?.alignment ?? 0
  if (Number.isFinite(anchorAlignment) === false || anchorAlignment < 0 || anchorAlignment > 1) {
    throw new RangeError('List anchor alignment must be finite and between 0 and 1.')
  }
  const anchorId = anchorItem === undefined ? undefined : listItemId(anchorItem.type, anchorItem.key)
  // A new key, type or alignment requests a new anchor, which holds until the user scrolls.
  const [anchor, setAnchor] = useState<AnchorRequest>({ id: anchorId, alignment: anchorAlignment, active: anchorId !== undefined })
  if (anchor.id !== anchorId || anchor.alignment !== anchorAlignment) {
    setAnchor({ id: anchorId, alignment: anchorAlignment, active: anchorId !== undefined })
  }

  const subscribe = useCallback((onChange: () => void) => dataSource.subscribe(onChange), [dataSource])
  const getSnapshot = useCallback((): ListDataSourceSnapshot<Types> => dataSource.getSnapshot(), [dataSource])
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  const [engine] = useState(() => new ListLayout(props.estimatedItemSize ?? 44))
  engine.estimate = props.estimatedItemSize ?? 44
  const items = useMemo(() => snapshot.entries.map((entry): LayoutItem => ({
    id: entry.id,
    type: entry.item.type,
    fixedSize: horizontal ? entry.item.width : entry.item.height,
  })), [snapshot, horizontal])
  if (engine.items !== items) engine.setItems(items)
  const cells = useMemo(() => {
    const map = new Map<string, RenderedCell<Types>>()
    for (const [index, entry] of snapshot.entries.entries()) map.set(entry.id, { entry: entry, index: index })
    return map
  }, [snapshot])

  const [viewport, setViewport] = useState({ offset: 0, size: 0 })
  const [, setRevision] = useState(0)
  const [pull, setPull] = useState(0)
  const slotsRef = useRef<Slot[]>([])
  const nextSlotId = useRef(1)
  const lastCells = useRef(new Map<number, RenderedCell<Types>>())
  const [attach, view] = useHostView(listView, undefined, gestureRecognizers)
  const scrollRef = useRef<HTMLElement | null>(null)
  const refreshing = refreshControl?.refreshing === true
  const leading = padStart + (refreshing && horizontal === false ? refreshHeight : 0)

  const overscan = Math.max(200, viewport.size * 0.75)
  const range = engine.range(viewport.offset - leading, viewport.size, overscan)
  const visible = items.slice(range.start, range.end)
  const slots = assignSlots(slotsRef.current, visible, () => nextSlotId.current++, poolLimit)
  const rangeRef = useRef(range)
  const cellsRef = useRef(cells)
  const leadingRef = useRef(leading)

  useLayoutEffect(() => {
    slotsRef.current = slots
    rangeRef.current = range
    cellsRef.current = cells
    leadingRef.current = leading
  })

  const measure = useCallback((element: Element): number => {
    const rect = element.getBoundingClientRect()
    const size = horizontal ? rect.width : rect.height
    const scroller = scrollRef.current
    if (scroller === null) return size
    const scrollerRect = scroller.getBoundingClientRect()
    const layoutSize = horizontal ? scroller.offsetWidth : scroller.offsetHeight
    const renderedSize = horizontal ? scrollerRect.width : scrollerRect.height
    // offsetWidth and offsetHeight are rounded, so only a difference of a pixel or more means the list is scaled.
    if (layoutSize <= 0 || renderedSize <= 0 || Math.abs(renderedSize - layoutSize) < 1) return size
    return size * layoutSize / renderedSize
  }, [horizontal])

  const [observer] = useState(() => typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver((entries) => {
    const scroller = scrollRef.current
    if (scroller === null || isHidden(scroller)) return
    const scrollOffset = horizontal ? scroller.scrollLeft : scroller.scrollTop
    const anchor = engine.indexAt(Math.max(0, scrollOffset - leadingRef.current))
    let anchorDelta = 0
    let changed = false
    for (const resize of entries) {
      const target = resize.target
      if (target instanceof HTMLElement === false) continue
      if (target === scroller) continue
      const slotId = Number(target.dataset.rnSlot)
      const slot = slotsRef.current.find((candidate) => candidate.id === slotId)
      if (slot?.itemId === undefined) continue
      const index = cellsRef.current.get(slot.itemId)?.index
      const box = resize.borderBoxSize[0]
      const size = box === undefined ? measure(target) : horizontal ? box.inlineSize : box.blockSize
      const delta = engine.measure(slot.itemId, size)
      if (delta === 0) continue
      changed = true
      if (index !== undefined && index < anchor) anchorDelta += delta
    }
    if (changed === false) return
    if (anchorDelta !== 0 && scrollOffset > 0) {
      if (horizontal) scroller.scrollLeft += anchorDelta
      else scroller.scrollTop += anchorDelta
    }
    setRevision((revision) => revision + 1)
  }))

  const slotElements = useRef(new Map<number, HTMLElement>())
  const observeSlot = useCallback((element: HTMLDivElement | null) => {
    if (element === null) return
    const slotId = Number(element.dataset.rnSlot)
    slotElements.current.set(slotId, element)
    observer?.observe(element)
    return () => {
      if (slotElements.current.get(slotId) === element) slotElements.current.delete(slotId)
      observer?.unobserve(element)
    }
  }, [observer])

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    if (scroller === null || isHidden(scroller)) return
    let changed = false
    let anchorDelta = 0
    const scrollOffset = horizontal ? scroller.scrollLeft : scroller.scrollTop
    const anchor = engine.indexAt(Math.max(0, scrollOffset - leading))
    for (const slot of slots) {
      const itemId = slot.itemId
      if (itemId === undefined) continue
      const element = slotElements.current.get(slot.id)
      if (element === undefined) continue
      const delta = engine.measure(itemId, measure(element))
      if (delta === 0) continue
      changed = true
      const index = cells.get(itemId)?.index
      if (index !== undefined && index < anchor) anchorDelta += delta
    }
    if (changed === false) return
    if (anchorDelta !== 0 && scrollOffset > 0) {
      if (horizontal) scroller.scrollLeft += anchorDelta
      else scroller.scrollTop += anchorDelta
    }
    setRevision((revision) => revision + 1)
  })

  useLayoutEffect(() => {
    const scroller = view.current?.element
    if (scroller === undefined) return
    scrollRef.current = scroller
    const read = () => {
      if (isHidden(scroller)) return
      const offset = horizontal ? scroller.scrollLeft : scroller.scrollTop
      const size = horizontal ? scroller.clientWidth : scroller.clientHeight
      setViewport((current) => current.offset === offset && current.size === size ? current : { offset: offset, size: size })
    }
    read()
    const onScroll = () => {
      const offset = horizontal ? scroller.scrollLeft : scroller.scrollTop
      const size = horizontal ? scroller.clientWidth : scroller.clientHeight
      const next = engine.range(offset - leadingRef.current, size, Math.max(200, size * 0.75))
      const current = rangeRef.current
      if (next.start !== current.start || next.end !== current.end) read()
    }
    const resizes = new ResizeObserver(read)
    resizes.observe(scroller)
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      resizes.disconnect()
      scroller.removeEventListener('scroll', onScroll)
    }
  }, [view, horizontal, engine])

  useLayoutEffect(() => () => observer?.disconnect(), [observer])

  // Aligns the anchored row after every layout pass, since measuring rows above it moves it.
  useLayoutEffect(() => {
    const scroller = scrollRef.current
    if (anchor.active === false || anchor.id === undefined || scroller === null || isHidden(scroller)) return
    const cell = cells.get(anchor.id)
    const item = cell === undefined ? undefined : items[cell.index]
    if (cell === undefined || item === undefined) return
    const size = horizontal ? scroller.clientWidth : scroller.clientHeight
    const start = leading + engine.offsetOf(cell.index)
    const free = size - padStart - padEnd - engine.sizeOf(item)
    const target = Math.min(Math.max(0, start - padStart - anchor.alignment * free), Math.max(0, total - size))
    const current = horizontal ? scroller.scrollLeft : scroller.scrollTop
    if (Math.abs(current - target) < 0.5) return
    if (horizontal) scroller.scrollLeft = target
    else scroller.scrollTop = target
  })

  useLayoutEffect(() => {
    const scroller = view.current?.element
    if (scroller === undefined || anchor.active === false) return
    const release = () => setAnchor((current) => current.active ? { ...current, active: false } : current)
    const onKey = (event: KeyboardEvent) => {
      if (scrollKeys.has(event.key)) release()
    }
    // Pointer presses on the scroller itself are scroll bar drags; presses on rows are not.
    const onPointer = (event: PointerEvent) => {
      if (event.target === scroller) release()
    }
    scroller.addEventListener('wheel', release, { passive: true })
    scroller.addEventListener('touchmove', release, { passive: true })
    scroller.addEventListener('pointerdown', onPointer)
    scroller.addEventListener('keydown', onKey)
    return () => {
      scroller.removeEventListener('wheel', release)
      scroller.removeEventListener('touchmove', release)
      scroller.removeEventListener('pointerdown', onPointer)
      scroller.removeEventListener('keydown', onKey)
    }
  }, [view, anchor.active])

  const latestRefresh = useRef(refreshControl)
  useLayoutEffect(() => {
    latestRefresh.current = refreshControl
  })
  const refreshEnabled = refreshControl !== undefined && horizontal === false
  useLayoutEffect(() => {
    const scroller = view.current?.element
    if (scroller === undefined || refreshEnabled === false) return
    let startY: number | undefined
    let distance = 0
    let wheelTimer: ReturnType<typeof setTimeout> | undefined
    const release = () => {
      if (distance >= refreshThreshold && latestRefresh.current?.refreshing === false) latestRefresh.current.onRefresh()
      distance = 0
      setPull(0)
    }
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      startY = scroller.scrollTop <= 0 && touch !== undefined ? touch.clientY : undefined
    }
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (startY === undefined || touch === undefined) return
      distance = Math.max(0, (touch.clientY - startY) * 0.5, -scroller.scrollTop)
      setPull(Math.min(distance, refreshHeight * 2))
    }
    const onTouchEnd = () => {
      if (startY === undefined) return
      startY = undefined
      release()
    }
    const onWheel = (event: WheelEvent) => {
      if (scroller.scrollTop > 0 || event.deltaY >= 0) return
      distance += -event.deltaY * 0.5
      setPull(Math.min(distance, refreshHeight * 2))
      if (wheelTimer !== undefined) clearTimeout(wheelTimer)
      wheelTimer = setTimeout(release, 160)
    }
    scroller.addEventListener('touchstart', onTouchStart, { passive: true })
    scroller.addEventListener('touchmove', onTouchMove, { passive: true })
    scroller.addEventListener('touchend', onTouchEnd)
    scroller.addEventListener('touchcancel', onTouchEnd)
    scroller.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      if (wheelTimer !== undefined) clearTimeout(wheelTimer)
      scroller.removeEventListener('touchstart', onTouchStart)
      scroller.removeEventListener('touchmove', onTouchMove)
      scroller.removeEventListener('touchend', onTouchEnd)
      scroller.removeEventListener('touchcancel', onTouchEnd)
      scroller.removeEventListener('wheel', onWheel)
    }
  }, [view, refreshEnabled])

  const [animation, setAnimation] = useState({ snapshot: snapshot, active: false })
  if (animation.snapshot !== snapshot) {
    setAnimation({ snapshot: snapshot, active: snapshot.animated })
  }
  useLayoutEffect(() => {
    if (animation.active === false) return
    const timer = setTimeout(() => setAnimation((current) => current === animation ? { snapshot: current.snapshot, active: false } : current), 320)
    return () => clearTimeout(timer)
  }, [animation])
  const animating = animation.snapshot === snapshot && animation.active

  const total = leading + engine.totalSize + padEnd
  const pullOffset = horizontal ? 0 : pull
  const rendered = slots.map((slot) => {
    const current = slot.itemId === undefined ? undefined : cells.get(slot.itemId)
    if (current !== undefined) lastCells.current.set(slot.id, current)
    const cell = current ?? lastCells.current.get(slot.id)
    const offset = current === undefined ? 0 : leading + engine.offsetOf(current.index) + pullOffset
    const item = cell?.entry.item
    const cellStyle: CSS = horizontal
      ? { position: 'absolute', top: padTop, bottom: padBottom, left: 0, translate: `${offset}px 0`, width: item?.width, height: item?.height }
      : { position: 'absolute', left: padLeft, right: padRight, top: 0, translate: `0 ${offset}px`, height: item?.height, width: item?.width }
    if (current === undefined) cellStyle.display = 'none'
    return (
      <div key={slot.id} className="rn" data-rn-slot={slot.id} style={cellStyle} ref={observeSlot}>
        {cell === undefined ? null : <ListCell entry={cell.entry} index={cell.index} renderers={renderers} />}
      </div>
    )
  })
  for (const slotId of lastCells.current.keys()) {
    if (slots.some((slot) => slot.id === slotId) === false) lastCells.current.delete(slotId)
  }

  const containerCss = scrollContainerCss(viewCss(withLayoutDefaults(defaultLayout, layout), style))
  const classes = ['rn', 'rn-scroll']
  if (props.showsVerticalScrollIndicator === false) classes.push('rn-hide-scrollbar-y')
  if (props.showsHorizontalScrollIndicator === false) classes.push('rn-hide-scrollbar-x')
  if (animating) classes.push('rn-list-animating')
  const showIndicator = refreshEnabled && (refreshing || pull > 0)
  const tint = refreshControl?.tintColor === undefined ? undefined : colorToCss(processColor(refreshControl.tintColor))
  const indicatorProgress = refreshing ? 1 : Math.min(1, pull / refreshThreshold)
  return (
    <div
      className={classes.join(' ')}
      style={isUserInteractionEnabled === false ? withoutPointerEvents(containerCss) : containerCss}
      aria-disabled={disabledAttribute(isUserInteractionEnabled, gestureRecognizers !== undefined)}
      ref={attach}
    >
      <div
        className="rn"
        style={horizontal
          ? { position: 'relative', flexShrink: 0, width: total, height: '100%' }
          : { position: 'relative', flexShrink: 0, height: total + pullOffset, width: '100%' }}
      >
        {showIndicator && (
          <div
            className="rn rn-refresh"
            role="progressbar"
            style={{ position: 'absolute', left: 0, right: 0, top: padStart + refreshOffset, height: refreshHeight, alignItems: 'center', justifyContent: 'center', opacity: indicatorProgress, color: tint }}
          >
            <div className={refreshing ? 'rn-spinner rn-spinning' : 'rn-spinner'} style={{ rotate: `${indicatorProgress * 270}deg` }} />
          </div>
        )}
        {rendered}
      </div>
    </div>
  )
}
