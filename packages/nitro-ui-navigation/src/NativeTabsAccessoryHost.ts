import { registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { NavigationTabsAccessory } from './specs/NavigationTabsAccessory.nitro'

interface NativeTabsAccessoryHostProps extends SharedViewProps {
  accessory: NavigationTabsAccessory
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationTabsAccessory: { view: NavigationTabsAccessory; props: NativeTabsAccessoryHostProps }
  }
}

export const NativeTabsAccessoryHost = registerView('NavigationTabsAccessory', (props) => props.accessory, viewPropsSetters)
