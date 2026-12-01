import { BaseNavigationContainer, NavigationContainerRefContext, type NavigationContainerProps, type NavigationContainerRef } from '@react-navigation/core'
import type { ParamListBase } from '@react-navigation/routers'
import { useContext, useEffect, type Ref } from 'react'

declare global {
  /** Installed by React Nitro DevTools in Debug builds. */
  var __REACT_NITRO_DEVTOOLS__: { inspectNavigation(container: NavigationContainerRef<ParamListBase> | undefined): void } | undefined
}

// Reports the container to DevTools, which shows the navigation graph and can navigate.
function DevToolsInspector() {
  const container = useContext(NavigationContainerRefContext)
  useEffect(() => {
    globalThis.__REACT_NITRO_DEVTOOLS__?.inspectNavigation(container)
    return () => globalThis.__REACT_NITRO_DEVTOOLS__?.inspectNavigation(undefined)
  }, [container])
  return null
}

/** Holds the navigation state. Render it once at the root of the app. */
export function NavigationContainer({ children, ...props }: NavigationContainerProps & { ref?: Ref<NavigationContainerRef<ParamListBase>> }) {
  return (
    <BaseNavigationContainer {...props}>
      {__DEV__ ? <DevToolsInspector /> : null}
      {children}
    </BaseNavigationContainer>
  )
}
