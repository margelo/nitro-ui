import { useState, type ReactNode } from 'react'
import { ViewControllerContext } from 'react-nitro-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { NavigationScreen } from './specs/NavigationScreen.nitro'

export function StackScreen({ children, title }: { children: ReactNode; title: string }) {
  const [screen] = useState(() => new NavigationScreen())
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost screen={screen} title={title}>
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
