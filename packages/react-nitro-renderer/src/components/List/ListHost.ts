import { ListView } from '../../specs/ListView.nitro'
import { viewPropsSetters } from '../../ViewPropSetters'
import { registerView } from '../../ViewRegistry'
import type { ViewProps } from '../View'

export type ListHostProps = Omit<ViewProps, 'children'>

export const ListHost = registerView('ListView', () => new ListView(), {
  ...viewPropsSetters,
})
