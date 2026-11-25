import type { ReactElement } from 'react'
import { registerView, viewPropsSetters, type ColorValue, type ViewProps } from 'react-nitro-renderer'
import { NavigationSharedElement } from './specs/NavigationSharedElement.nitro'
import type { StackNavigationOptions } from './StackNavigationOptions'

/** Props for a {@link SharedElement}. */
export interface SharedElementProps extends Omit<ViewProps<ColorValue>, 'children'> {
  /** An identifier unique on this screen and shared with the corresponding view on the other screen. */
  id: string
  /** A single native view to animate, such as an image. */
  children: ReactElement
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    NavigationSharedElement: { view: NavigationSharedElement; props: SharedElementProps }
  }
}

/** Marks its child for a transition selected by {@link StackNavigationOptions.sharedElementId}. */
export const SharedElement = registerView('NavigationSharedElement', () => new NavigationSharedElement(), {
  ...viewPropsSetters,
  id: (view, id) => { view.sharedElementId = id },
})
