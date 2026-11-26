import { useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { RendererContext } from '../../contexts/RendererContext'
import { RootLayoutContext } from '../../contexts/RootLayoutContext'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import type { ListItemDescriptor, ListView } from '../../specs/ListView.nitro'
import type { ReactRoot } from '../../types/ReactRoot'
import type { SharedViewProps } from '../View'
import type { ListDataSource, ListDataSourceEntry, ListDataSourceSnapshot, ListItem } from './ListDataSource'
import { ListHost } from './ListHost'

type CellSlot<Types> = {
  id: number
  entry: ListDataSourceEntry<Types>
  index: number
  container: ReactRoot
  requestLayout: () => void
}

/** Renderers for {@linkcode List}. Component state belongs to the recycled cell. */
export type ListRenderers<Types> = {
  [Type in keyof Types & string]: (info: { item: ListItem<Types, Type>; index: number }) => ReactNode
}

/** Native viewport measurements for the list's scroll axis. */
export interface ListVisibility<Types> {
  /** Portion of an item that must be inside the viewport, from 0 to 100. */
  minimumVisiblePercent: number
  /** Continuous time above the threshold, in milliseconds. */
  minimumViewTimeMs: number
  /** Reports items in data-source order once per qualifying visit. Leaving and re-entering starts another visit. */
  onItemsVisible: (items: readonly ListItem<Types>[]) => void
}

/** Props for a self-sizing native {@linkcode List}. */
export interface ListProps<Types> extends Omit<SharedViewProps, 'children'> {
  /**
   * Borrowed by the list. Unmounting unsubscribes without releasing the source.
   * Changing its identity resets the scroll position and cell state.
   */
  dataSource: ListDataSource<Types>
  /** Renders each item type using its corresponding payload type. */
  renderers: ListRenderers<Types>
  /**
   * Scrolls horizontally when true and vertically by default. Cells fill the
   * available space on the cross axis and size to their content on the scroll axis.
   * Set an item's width or height to override that dimension. Changing the axis
   * resets the scroll position and cell state.
   */
  horizontal?: boolean
  /**
   * Initial size of an unmeasured item along the scroll axis, in points.
   * Supply a positive, finite number. iOS defaults to 44 points.
   * This hint is used by iOS Flow Layout.
   */
  estimatedItemSize?: number
  /**
   * Space inside the scrolling content, in points. Edges must be finite and non-negative.
   * Missing edges default to zero. Include safe-area insets here if the list extends into them.
   */
  contentPadding?: Partial<EdgeInsets>
  /** Observe actual visible rows, including cells scrolled into view after recycling. */
  visibility?: ListVisibility<Types>
  /** Shows the vertical scroll indicator. Defaults to true; removing the prop restores it. */
  showsVerticalScrollIndicator?: boolean
  /** Shows the horizontal scroll indicator. Defaults to true; removing the prop restores it. */
  showsHorizontalScrollIndicator?: boolean
}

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
}) {
  return useMemo(() => renderItem(renderers, entry.item, index), [entry, index, renderers])
}

/** A recycling native list driven by stable, typed data-source snapshots. */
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

function ListInstance<Types>(props: ListProps<Types>) {
  const { dataSource, renderers, horizontal = false, layout, visibility, ...viewProps } = props
  const contextRenderer = useContext(RendererContext)
  if (contextRenderer === undefined) {
    throw new Error('List must be used inside a React Nitro root.')
  }
  const renderer = contextRenderer
  const [slots] = useState(() => {
    return new Map<number, CellSlot<Types>>()
  })
  const [, setRevision] = useState(0)
  const onItemsVisible = visibility?.onItemsVisible
  const onVisibleCells = useCallback((cells: number[]) => {
    if (onItemsVisible === undefined) return
    const visible: CellSlot<Types>[] = []
    for (const cell of cells) {
      const slot = slots.get(cell)
      if (slot !== undefined) visible.push(slot)
    }
    if (visible.length === 0) return
    visible.sort((left, right) => left.index - right.index)
    const items = visible.map(slot => slot.entry.item)
    onItemsVisible(items)
  }, [onItemsVisible, slots])
  const minimumVisiblePercent = visibility?.minimumVisiblePercent
  const minimumViewTimeMs = visibility?.minimumViewTimeMs
  const observation = useMemo(() => {
    if (minimumVisiblePercent === undefined || minimumViewTimeMs === undefined) return undefined
    if (Number.isFinite(minimumVisiblePercent) === false || minimumVisiblePercent < 0 || minimumVisiblePercent > 100) {
      throw new RangeError('List minimumVisiblePercent must be between 0 and 100.')
    }
    if (Number.isFinite(minimumViewTimeMs) === false || minimumViewTimeMs < 0) {
      throw new RangeError('List minimumViewTimeMs must be finite and non-negative.')
    }
    return { percent: minimumVisiblePercent, milliseconds: minimumViewTimeMs, callback: onVisibleCells }
  }, [minimumVisiblePercent, minimumViewTimeMs, onVisibleCells])

  const attachList = useCallback((view: ListView | null) => {
    if (view === null) {
      return
    }
    const list = view
    let connected = true
    let applying = false
    let appliedEntries: readonly ListDataSourceEntry<Types>[] = []
    let pending: ListDataSourceSnapshot<Types> | undefined

    function apply(snapshot: ListDataSourceSnapshot<Types>) {
      if (applying) {
        pending = snapshot
        return
      }
      applying = true
      // UIKit can ask for outgoing cells while an animated snapshot is applying.
      const entries = new Map<string, ListDataSourceEntry<Types>>()
      for (const entry of appliedEntries) {
        entries.set(entry.id, entry)
      }
      const descriptors: ListItemDescriptor[] = []
      for (const entry of snapshot.entries) {
        entries.set(entry.id, entry)
        descriptors.push({
          id: entry.id,
          type: entry.item.type,
          version: entry.version,
          width: entry.item.width,
          height: entry.item.height,
        })
      }
      list.applySnapshot(descriptors, snapshot.animated, (cellId, content, itemId, index) => {
        if (connected === false) {
          return
        }
        const entry = entries.get(itemId)
        if (entry === undefined) {
          throw new Error(`Native List requested an item outside its snapshot: ${itemId}`)
        }
        renderer.flushSync(() => {
          const existing = slots.get(cellId)
          if (existing === undefined) {
            const container: ReactRoot = { rootView: content }
            const slot: CellSlot<Types> = {
              id: cellId,
              entry: entry,
              index: index,
              container: container,
              requestLayout: () => renderer.requestPortalLayout(container),
            }
            slots.set(cellId, slot)
          } else {
            existing.entry = entry
            existing.index = index
          }
          setRevision((revision) => revision + 1)
        })
      }, () => {
        if (connected === false) {
          return
        }
        appliedEntries = snapshot.entries
        const retainedIds = new Set<string>()
        for (const entry of appliedEntries) {
          retainedIds.add(entry.id)
        }
        for (const id of entries.keys()) {
          if (retainedIds.has(id) === false) {
            entries.delete(id)
          }
        }
        for (const [cellId, slot] of slots) {
          if (retainedIds.has(slot.entry.id) === false) {
            slots.delete(cellId)
          }
        }
        setRevision((revision) => revision + 1)
        applying = false
        const next = pending
        pending = undefined
        if (next !== undefined) {
          apply(next)
        }
      })
    }

    const unsubscribe = dataSource.subscribe(apply)
    const snapshot = dataSource.getSnapshot()
    apply(snapshot)
    return () => {
      connected = false
      unsubscribe()
      pending = undefined
      list.clearDataSource()
      slots.clear()
    }
  }, [dataSource, renderer, slots])

  const portals = []
  for (const slot of slots.values()) {
    const content = (
      <RootLayoutContext.Provider value={slot.requestLayout}>
        <ListCell entry={slot.entry} index={slot.index} renderers={renderers} />
      </RootLayoutContext.Provider>
    )
    const key = slot.id.toString()
    const portal = renderer.createPortal(content, slot.container, key)
    portals.push(portal)
  }

  return (
    <>
      <ListHost
        {...viewProps}
        ref={attachList}
        horizontal={horizontal}
        observation={observation}
        layout={{ flex: 1, overflow: 'hidden', ...layout }}
      />
      {portals}
    </>
  )
}
