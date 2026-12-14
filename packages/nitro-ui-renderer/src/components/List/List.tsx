import { useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useOnScroll } from '../../hooks/useOnScroll'
import type { ScrollEvent } from '../../specs/ScrollEvent'
import { RendererContext } from '../../contexts/RendererContext'
import type { RefreshControl } from '../RefreshControl'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import type { ListItemDescriptor, ListView } from '../../specs/ListView.nitro'
import type { ReactRoot } from '../../types/ReactRoot'
import type { SharedViewProps } from '../View'
import type { ListDataSource, ListDataSourceEntry, ListDataSourceSnapshot, ListItem } from './ListDataSource'
import { ListHost, type ListEdgeObserver } from './ListHost'

type CellSlot<Types> = {
  id: number
  entry: ListDataSourceEntry<Types>
  index: number
  container: ReactRoot
}

/** Renderers for {@linkcode List}. Component state belongs to the recycled cell. */
export type ListRenderers<Types> = {
  [Type in keyof Types & string]: (info: { item: ListItem<Types, Type>; index: number }) => ReactNode
}

/** Props for a self-sizing native {@linkcode List}. */
export interface ListProps<Types> extends Omit<SharedViewProps, 'children'> {
  /**
   * Borrowed by the list. Unmounting unsubscribes without releasing the source.
   * Changing its identity resets the scroll position and cell state.
   */
  dataSource: ListDataSource<Types>
  /**
   * Keeps this row aligned in the padded viewport until the user drags.
   * Alignment runs from 0 (leading edge, the default) to 1 (trailing edge).
   * 0.5 centers the row. The list clamps the result to its scrollable range.
   * The row may arrive in a later snapshot. Changing the key, type or alignment
   * requests a new anchor. Removing the prop cancels it.
   */
  anchorItem?: Pick<ListItem<Types>, 'type' | 'key'> & { alignment?: number }
  /**
   * Rows of a vertical list that stay at its top edge once they are scrolled past, such as section headers.
   * The last one scrolled past is shown, and the next one pushes it out. The list renders a second copy of the
   * row for this, so state inside the row is not shared with the copy.
   */
  stickyItems?: readonly Pick<ListItem<Types>, 'type' | 'key'>[]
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
  /** Called when the native content offset changes. */
  onScroll?: (event: ScrollEvent) => void
  /**
   * Called once when the scroll position comes within `onStartReachedThreshold` of the first row, for example to
   * load earlier rows. Called again after the position has left the threshold or the row count has changed.
   * The list checks the distance natively and only calls JavaScript when the start is reached.
   */
  onStartReached?: (info: { distanceFromStart: number }) => void
  /** Distance from the start in viewport lengths. Defaults to 0.5. Zero means the leading edge. */
  onStartReachedThreshold?: number
  /**
   * Called once when the scroll position comes within `onEndReachedThreshold` of the last row, for example to
   * load the next page. Rows that do not fill the viewport are at their end. Called again after the position has
   * left the threshold or the row count has changed. The list checks the distance natively and only calls
   * JavaScript when the end is reached.
   */
  onEndReached?: (info: { distanceFromEnd: number }) => void
  /** Distance from the end in viewport lengths. Defaults to 0.5. Zero means the trailing edge. */
  onEndReachedThreshold?: number
  /** Enables native pull-to-refresh on vertical lists. Removing it disables the gesture. */
  refreshControl?: RefreshControl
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

function validateThreshold(name: string, threshold: number | undefined) {
  if (threshold !== undefined && (Number.isFinite(threshold) === false || threshold < 0)) {
    throw new RangeError(`List ${name} must be finite and non-negative.`)
  }
}

/** A recycling native list driven by stable, typed data-source snapshots. */
export function List<Types>(props: ListProps<Types>) {
  const estimate = props.estimatedItemSize
  if (estimate !== undefined && (Number.isFinite(estimate) === false || estimate <= 0)) {
    throw new RangeError('List estimatedItemSize must be a positive, finite number.')
  }
  validateThreshold('onStartReachedThreshold', props.onStartReachedThreshold)
  validateThreshold('onEndReachedThreshold', props.onEndReachedThreshold)
  const [instance, setInstance] = useState(() => ({ dataSource: props.dataSource, key: 0 }))
  if (instance.dataSource !== props.dataSource) {
    setInstance({ dataSource: props.dataSource, key: instance.key + 1 })
  }
  const axis = props.horizontal === true ? 'horizontal' : 'vertical'
  return <ListInstance {...props} key={`${instance.key}-${axis}`} />
}

function ListInstance<Types>(props: ListProps<Types>) {
  // The React Compiler skips this component, because it changes the slots Map in place.
  'use no memo'
  const {
    dataSource, renderers, anchorItem, horizontal = false, onScroll, layout,
    onStartReached, onStartReachedThreshold = 0.5, onEndReached, onEndReachedThreshold = 0.5, ...viewProps
  } = props
  const listRef = useOnScroll<ListView>(onScroll)
  const startReached = useMemo((): ListEdgeObserver | undefined => {
    if (onStartReached === undefined) return undefined
    return {
      threshold: onStartReachedThreshold,
      callback: (distance) => onStartReached({ distanceFromStart: distance }),
    }
  }, [onStartReached, onStartReachedThreshold])
  const endReached = useMemo((): ListEdgeObserver | undefined => {
    if (onEndReached === undefined) return undefined
    return {
      threshold: onEndReachedThreshold,
      callback: (distance) => onEndReached({ distanceFromEnd: distance }),
    }
  }, [onEndReached, onEndReachedThreshold])
  const contextRenderer = useContext(RendererContext)
  if (contextRenderer === undefined) {
    throw new Error('List must be used inside a NitroUI root.')
  }
  const renderer = contextRenderer
  const [slots] = useState(() => {
    return new Map<number, CellSlot<Types>>()
  })
  const [, setRevision] = useState(0)

  const attachList = useCallback((view: ListView | null) => {
    listRef.current = view
    if (view === null) {
      return
    }
    const list = view
    const warnedTypes = __DEV__ ? new Set<string>() : undefined
    let connected = true
    let applying = false
    let appliedEntries: readonly ListDataSourceEntry<Types>[] | undefined
    let pending: ListDataSourceSnapshot<Types> | undefined
    // Payloads from an equivalent replacement that native never received.
    let refreshedEntries: readonly ListDataSourceEntry<Types>[] | undefined

    function apply(snapshot: ListDataSourceSnapshot<Types>) {
      if (applying) {
        pending = snapshot
        return
      }
      const previous = appliedEntries
      const incoming = snapshot.entries
      if (previous !== undefined && previous.length === incoming.length) {
        // This runs for every replacement. An indexed loop avoids a callback per row.
        let equivalent = true
        for (let index = 0; index < incoming.length; index++) {
          const entry = incoming[index]
          const oldEntry = previous[index]
          if (entry === undefined || oldEntry === undefined || entry.id !== oldEntry.id || entry.version !== oldEntry.version) {
            equivalent = false
            break
          }
        }
        if (equivalent) {
          // Native already has these IDs, versions and order. The renderer it holds
          // reads the new payloads by index for cells that bind later.
          appliedEntries = snapshot.entries
          refreshedEntries = snapshot.entries
          return
        }
      }

      applying = true
      refreshedEntries = undefined
      const entries = new Map<string, ListDataSourceEntry<Types>>()
      // UIKit can ask for outgoing cells while an animated snapshot is applying.
      // Those are rare, so the lookup of previous rows is built only on the first miss.
      let outgoingEntries: readonly ListDataSourceEntry<Types>[] | undefined = appliedEntries
      let outgoing: Map<string, ListDataSourceEntry<Types>> | undefined
      function findEntry(itemId: string, index: number): ListDataSourceEntry<Types> | undefined {
        const refreshed = refreshedEntries?.[index]
        if (refreshed !== undefined && refreshed.id === itemId) {
          return refreshed
        }
        const entry = entries.get(itemId)
        if (entry !== undefined || outgoingEntries === undefined) {
          return entry
        }
        if (outgoing === undefined) {
          outgoing = new Map()
          for (const previous of outgoingEntries) {
            outgoing.set(previous.id, previous)
          }
        }
        return outgoing.get(itemId)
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
        const entry = findEntry(itemId, index)
        if (entry === undefined) {
          throw new Error(`Native List requested an item outside its snapshot: ${itemId}`)
        }
        const start = __DEV__ ? performance.now() : 0
        renderer.flushSync(() => {
          const existing = slots.get(cellId)
          if (existing === undefined) {
            const container: ReactRoot = { rootView: content }
            const slot: CellSlot<Types> = {
              id: cellId,
              entry: entry,
              index: index,
              container: container,
            }
            slots.set(cellId, slot)
          } else {
            existing.entry = entry
            existing.index = index
          }
          setRevision((revision) => revision + 1)
        })
        if (__DEV__ && warnedTypes !== undefined) {
          const elapsed = performance.now() - start
          const type = entry.item.type
          if (elapsed > 1000 / 120 && !warnedTypes.has(type)) {
            warnedTypes.add(type)
            const duration = elapsed.toFixed(1)
            console.warn(
              `[List] Binding row type "${type}" at index ${index} took ${duration} ms on the UI thread. ` +
              'A frame at 120 Hz is 8.3 ms. Profile the row render and commit in a Release build, ' +
              'and move repeated work out of the row render.',
            )
          }
        }
      }, () => {
        if (connected === false) {
          return
        }
        appliedEntries = snapshot.entries
        outgoingEntries = undefined
        outgoing = undefined
        let removedSlot = false
        for (const [cellId, slot] of slots) {
          if (entries.has(slot.entry.id) === false) {
            slots.delete(cellId)
            removedSlot = true
          }
        }
        if (removedSlot) {
          setRevision((revision) => revision + 1)
        }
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
      listRef.current = null
      connected = false
      unsubscribe()
      pending = undefined
      list.clearRefreshControl()
      list.clearDataSource()
      slots.clear()
    }
  }, [dataSource, renderer, slots, listRef])

  const portals: ReactNode[] = []
  for (const slot of slots.values()) {
    const content = <ListCell entry={slot.entry} index={slot.index} renderers={renderers} />
    const key = slot.id.toString()
    const portal = renderer.createPortal(content, slot.container, key)
    portals.push(portal)
  }

  return (
    <>
      <ListHost
        {...viewProps}
        anchorItem={anchorItem}
        startReached={startReached}
        endReached={endReached}
        ref={attachList}
        horizontal={horizontal}
        layout={{ flex: 1, overflow: 'hidden', ...layout }}
      />
      {portals}
    </>
  )
}
