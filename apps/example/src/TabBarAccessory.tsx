import { useSyncExternalStore } from 'react'
import { View } from 'nitro-ui-renderer'
import type { BottomAccessoryProps } from 'nitro-ui-navigation'
import { Text } from './Text'

const listeners = new Set<() => void>()
let shown = false

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Shows the tab bar accessory, or hides it again. */
export function toggleTabBarAccessory() {
  shown = !shown
  listeners.forEach((listener) => listener())
}

export function useTabBarAccessoryShown() {
  return useSyncExternalStore(subscribe, () => shown)
}

export function renderTabBarAccessory({ placement }: BottomAccessoryProps) {
  return <TabBarAccessory placement={placement} />
}

/** Says where the tab bar shows it: scroll a screen down on iOS 26 and later to see it move beside the minimized bar. */
function TabBarAccessory({ placement }: BottomAccessoryProps) {
  return (
    <View layout={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
      <Text numberOfLines={1}>{placement === 'inline' ? 'Inline accessory' : 'Tab bar accessory'}</Text>
    </View>
  )
}
