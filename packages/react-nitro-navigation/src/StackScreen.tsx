import { useState, type ReactNode } from 'react'
import { ViewControllerContext } from 'react-nitro-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { NavigationScreen } from './specs/NavigationScreen.nitro'

export function StackScreen({ children, title }: { children: ReactNode; title: string }) {
  const [screen] = useState(() => new NavigationScreen())
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost
        screen={screen}
        title={title}
        layout={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
