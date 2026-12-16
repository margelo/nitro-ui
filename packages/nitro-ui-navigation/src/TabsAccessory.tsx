import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { SharedViewProps } from 'nitro-ui-renderer'
import { NativeTabsAccessoryHost } from './NativeTabsAccessoryHost'
import { NavigationTabsAccessory, type TabsAccessoryPlacement } from './specs/NavigationTabsAccessory.nitro'

/** What the `bottomAccessory` of a bottom tab navigator renders with. */
export interface BottomAccessoryProps {
  /** Where the tab bar shows the accessory. `inline` only on iOS 26 and later, after the tab bar has minimized. */
  placement: TabsAccessoryPlacement
}

/** Renders the bottom accessory of a tab navigator and keeps its content at the size the tab bar gives it. */
export function TabsAccessory({ render }: { render: (props: BottomAccessoryProps) => ReactNode }) {
  const [accessory] = useState(() => new NavigationTabsAccessory())
  const store = useMemo(() => {
    const initial = accessory.getFrame()
    let snapshot = { width: initial.width, height: initial.height, placement: accessory.placement }
    return {
      getSnapshot: () => {
        const frame = accessory.getFrame()
        const placement = accessory.placement
        if (frame.width === snapshot.width && frame.height === snapshot.height && placement === snapshot.placement) {
          return snapshot
        }
        snapshot = { width: frame.width, height: frame.height, placement: placement }
        return snapshot
      },
      subscribe: (onChange: () => void) => {
        const subscription = accessory.addOnChangeListener(onChange)
        return subscription.remove
      },
    }
  }, [accessory])
  const environment = useSyncExternalStore(store.subscribe, store.getSnapshot)
  let layout: SharedViewProps['layout']
  if (accessory.isSystemSized) {
    layout = { position: 'absolute', top: 0, left: 0, width: environment.width, height: environment.height }
  } else {
    layout = { position: 'absolute', left: 0, right: 0, bottom: 0 }
  }
  return (
    <NativeTabsAccessoryHost accessory={accessory} layout={layout}>
      {render({ placement: environment.placement })}
    </NativeTabsAccessoryHost>
  )
}
