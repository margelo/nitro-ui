import type { ListRefreshControl } from './ListRefreshControl'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import { ListView } from '../../specs/ListView.nitro'
import { viewPropsSetters } from '../../ViewPropSetters'
import { registerView } from '../../ViewRegistry'
import type { ViewProps } from '../View'
import { processColor, type ColorValue } from '../../ColorValue'

export type ListHostProps = Omit<ViewProps<ColorValue>, 'children'> & {
  horizontal: boolean
  refreshControl?: ListRefreshControl
  estimatedItemSize?: number
  contentPadding?: Partial<EdgeInsets>
  showsVerticalScrollIndicator?: boolean
  showsHorizontalScrollIndicator?: boolean
}

export const ListHost = registerView('ListView', (props) => {
  const list = new ListView()
  list.setHorizontal(props.horizontal)
  return list
}, {
  ...viewPropsSetters,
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
