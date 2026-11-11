import { ListView } from '../../specs/ListView.nitro'
import { viewPropsSetters } from '../../ViewPropSetters'
import { registerView } from '../../ViewRegistry'
import type { ViewProps } from '../View'

export type ListHostProps = Omit<ViewProps<number>, 'children'> & {
  horizontal: boolean
  estimatedItemSize?: number
}

export const ListHost = registerView('ListView', (props) => {
  const list = new ListView()
  list.setHorizontal(props.horizontal)
  return list
}, {
  ...viewPropsSetters,
  estimatedItemSize(list, value) {
    list.setEstimatedItemSize(value)
  },
})
