import { useState, type ReactNode } from 'react'
import { ViewControllerContext } from 'react-nitro-renderer'
import { NativeScreenHost } from './NativeScreenHost'
import { useViewControllerSize } from './useViewControllerSize'
import { NavigationScreen, type TabBarImage } from './specs/NavigationScreen.nitro'

export function StackScreen({ children, title, headerShown, sharedElementId, tabBarImage, tabBarSFSymbol, tabBarBadge }: {
  children: ReactNode
  title: string
  headerShown: boolean
  sharedElementId: string | undefined
  tabBarImage: TabBarImage | undefined
  tabBarSFSymbol: string | undefined
  tabBarBadge: string | undefined
}) {
  const [screen] = useState(() => new NavigationScreen())
  const size = useViewControllerSize(screen.viewController)
  return (
    <ViewControllerContext.Provider value={screen.viewController}>
      <NativeScreenHost
        screen={screen}
        title={title}
        headerShown={headerShown}
        sharedElementId={sharedElementId}
        tabBarImage={tabBarImage}
        tabBarSFSymbol={tabBarSFSymbol}
        tabBarBadge={tabBarBadge}
        layout={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height }}
      >
        {children}
      </NativeScreenHost>
    </ViewControllerContext.Provider>
  )
}
