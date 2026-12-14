import type { RefreshControl } from '../RefreshControl'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import { ListView } from '../../specs/ListView.nitro'
import { viewPropsSetters } from '../../ViewPropSetters'
import { registerView } from '../../ViewRegistry'
import type { SharedViewProps } from '../View'
import { processColor } from '../../ColorValue'
import { listItemId } from './ListDataSource'

export type ListHostProps = Omit<SharedViewProps, 'children'> & {
  horizontal: boolean
  anchorItem?: { type: string; key: string; alignment?: number }
  refreshControl?: RefreshControl
  stickyItems?: readonly { type: string; key: string }[]
  startReached?: ListEdgeObserver
  endReached?: ListEdgeObserver
  estimatedItemSize?: number
  contentPadding?: Partial<EdgeInsets>
  showsVerticalScrollIndicator?: boolean
  showsHorizontalScrollIndicator?: boolean
}

export type ListEdgeObserver = { threshold: number; callback: (distance: number) => void }

function isSameObserver(value: ListEdgeObserver | undefined, previous: ListEdgeObserver | undefined) {
  return value?.threshold === previous?.threshold && value?.callback === previous?.callback
}

export const ListHost = registerView('ListView', (props) => {
  const list = new ListView(queueMicrotask)
  list.setHorizontal(props.horizontal)
  return list
}, {
  ...viewPropsSetters,
  anchorItem(list, value, previous) {
    const alignment = value?.alignment ?? 0
    const previousAlignment = previous?.alignment ?? 0
    if (value?.type === previous?.type && value?.key === previous?.key && alignment === previousAlignment) return
    if (Number.isFinite(alignment) === false || alignment < 0 || alignment > 1) {
      throw new RangeError('List anchor alignment must be finite and between 0 and 1.')
    }
    const id = value === undefined ? undefined : listItemId(value.type, value.key)
    list.setAnchorItemId(id, alignment)
  },
  refreshControl(list, value, previous) {
    if (value === undefined) {
      list.clearRefreshControl()
      return
    }
    const offset = value.progressViewOffset ?? 0
    if (Number.isFinite(offset) === false) {
      throw new RangeError('List refreshControl progressViewOffset must be finite.')
    }
    if (previous?.onRefresh === value.onRefresh && previous.refreshing === value.refreshing &&
        previous.tintColor === value.tintColor && (previous.progressViewOffset ?? 0) === offset) return
    const tint = value.tintColor === undefined ? undefined : processColor(value.tintColor)
    list.setRefreshControl(value.onRefresh, value.refreshing, offset, tint)
  },
  startReached(list, value, previous) {
    if (isSameObserver(value, previous)) return
    list.setOnStartReached(value?.threshold ?? 0, value?.callback)
  },
  endReached(list, value, previous) {
    if (isSameObserver(value, previous)) return
    list.setOnEndReached(value?.threshold ?? 0, value?.callback)
  },
  stickyItems(list, value, previous) {
    const items = value ?? []
    const previousItems = previous ?? []
    const unchanged = items.length === previousItems.length && items.every((item, index) => {
      const other = previousItems[index]
      return other !== undefined && other.type === item.type && other.key === item.key
    })
    if (unchanged) return
    const ids = items.map((item) => listItemId(item.type, item.key))
    list.setStickyItemIds(ids)
  },
  contentPadding(list, value, previous) {
    const top = value?.top ?? 0
    const right = value?.right ?? 0
    const bottom = value?.bottom ?? 0
    const left = value?.left ?? 0
    if (
      top === (previous?.top ?? 0) &&
      right === (previous?.right ?? 0) &&
      bottom === (previous?.bottom ?? 0) &&
      left === (previous?.left ?? 0)
    ) {
      return
    }
    const padding: EdgeInsets = { top: top, right: right, bottom: bottom, left: left }
    list.setContentPadding(padding)
  },
  showsVerticalScrollIndicator(list, value) {
    list.showsVerticalScrollIndicator = value ?? true
  },
  showsHorizontalScrollIndicator(list, value) {
    list.showsHorizontalScrollIndicator = value ?? true
  },
  estimatedItemSize(list, value) {
    list.setEstimatedItemSize(value)
  },
})
