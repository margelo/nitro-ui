import { processColor, type ColorValue, registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { TabBarOptions } from './TabNavigationOptions'
import type { NavigationTabs } from './specs/NavigationTabs.nitro'

interface NativeTabsHostProps extends SharedViewProps {
  tabs: NavigationTabs
  selectedIndex: number
  colors: TabBarOptions
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationTabs: { view: NavigationTabs; props: NativeTabsHostProps }
  }
}

export const NativeTabsHost = registerView('NavigationTabs', (props) => props.tabs, {
  ...viewPropsSetters,
  colors: (tabs, options) => {
    const color = (value: ColorValue | undefined) => value === undefined ? undefined : processColor(value)
    tabs.colors = {
      activeTint: color(options.tabBarActiveTintColor),
      inactiveTint: color(options.tabBarInactiveTintColor),
      background: color(options.tabBarBackgroundColor),
      indicator: color(options.tabBarActiveIndicatorColor),
    }
  },
  selectedIndex: (tabs, index) => { tabs.selectedIndex = index },
})
