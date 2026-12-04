import { registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { NavigationSplit, SplitBehavior, SplitDisplayMode } from './specs/NavigationSplit.nitro'

interface NativeSplitHostProps extends SharedViewProps {
  split: NavigationSplit
  collapsed: boolean
  displayMode: SplitDisplayMode
  splitBehavior: SplitBehavior
  showsSidebarToggle: boolean
  sidebarWidth: number | undefined
  minimumSidebarWidth: number | undefined
  maximumSidebarWidth: number | undefined
  inspectorVisible: boolean
  inspectorWidth: number | undefined
  minimumDetailWidth: number | undefined
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationSplit: { view: NavigationSplit; props: NativeSplitHostProps }
  }
}

export const NativeSplitHost = registerView('NavigationSplit', (props) => props.split, {
  ...viewPropsSetters,
  collapsed: (split, collapsed) => { split.prefersCollapsed = collapsed },
  displayMode: (split, displayMode) => { split.preferredDisplayMode = displayMode },
  splitBehavior: (split, behavior) => { split.preferredSplitBehavior = behavior },
  showsSidebarToggle: (split, shown) => { split.showsSidebarToggle = shown },
  sidebarWidth: (split, width) => { split.preferredSidebarWidth = width },
  minimumSidebarWidth: (split, width) => { split.minimumSidebarWidth = width },
  maximumSidebarWidth: (split, width) => { split.maximumSidebarWidth = width },
  inspectorVisible: (split, visible) => { split.inspectorVisible = visible },
  inspectorWidth: (split, width) => { split.preferredInspectorWidth = width },
  minimumDetailWidth: (split, width) => { split.minimumDetailWidth = width },
})
