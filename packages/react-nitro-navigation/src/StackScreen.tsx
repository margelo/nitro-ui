import { useState, type ReactNode } from 'react'
import { ViewControllerContext } from 'react-nitro-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { useViewControllerSize } from './useViewControllerSize'
import { NavigationScreen } from './specs/NavigationScreen.nitro'

export function StackScreen({ children, title, sharedElementId }: {
  children: ReactNode
  title: string
  sharedElementId: string | undefined
}) {
  const [screen] = useState(() => new NavigationScreen())
  const size = useViewControllerSize(screen.viewController)
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost
        screen={screen}
        title={title}
        sharedElementId={sharedElementId}
        layout={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
