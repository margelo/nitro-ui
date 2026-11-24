import { registerView, viewPropsSetters, type ColorValue, type ViewProps } from 'react-nitro-renderer'
import type { NavigationTabs } from './specs/NavigationTabs.nitro'

interface NativeTabsHostProps extends ViewProps<ColorValue> {
  tabs: NavigationTabs
  selectedIndex: number
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    NavigationTabs: { view: NavigationTabs; props: NativeTabsHostProps }
  }
}

export const NativeTabsHost = registerView('NavigationTabs', (props) => props.tabs, {
  ...viewPropsSetters,
  selectedIndex: (tabs, index) => { tabs.selectedIndex = index },
})
