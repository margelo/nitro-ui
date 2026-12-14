import { registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { NavigationTabs, TabBarMinimizeBehavior } from './specs/NavigationTabs.nitro'

interface NativeTabsHostProps extends SharedViewProps {
  tabs: NavigationTabs
  selectedIndex: number
  tabBarMinimizeBehavior: TabBarMinimizeBehavior
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationTabs: { view: NavigationTabs; props: NativeTabsHostProps }
  }
}

export const NativeTabsHost = registerView('NavigationTabs', (props) => props.tabs, {
  ...viewPropsSetters,
  selectedIndex: (tabs, index) => { tabs.selectedIndex = index },
  tabBarMinimizeBehavior: (tabs, behavior) => { tabs.tabBarMinimizeBehavior = behavior },
})
