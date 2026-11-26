import type { EdgeInsets } from '../../specs/EdgeInsets'
import { ListView } from '../../specs/ListView.nitro'
import { viewPropsSetters } from '../../ViewPropSetters'
import { registerView } from '../../ViewRegistry'
import type { SharedViewProps } from '../View'

export type ListHostProps = Omit<SharedViewProps, 'children'> & {
  horizontal: boolean
  observation?: { percent: number; milliseconds: number; callback: (cells: number[]) => void }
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
  observation(list, value, previous) {
    if (value === undefined && previous === undefined) return
    list.observeVisibleCells(value?.percent ?? 0, value?.milliseconds ?? 0, value?.callback)
  },
  estimatedItemSize(list, value) {
    list.setEstimatedItemSize(value)
  },
})
