import { useContext, useSyncExternalStore } from 'react'
import { WindowContext } from '../contexts/WindowContext'
import type { Size } from '../specs/Size'
import type { Window } from '../specs/Window.nitro'
import { getWindowSizeStore } from '../windowSizeStore'

export function useWindowContext(): Window {
  const window = useContext(WindowContext)
  if (window === undefined) {
    throw new Error(
      'This hook must be used inside a NitroUI window root created by registerApp() or renderRoot(element, viewController, window).',
    )
  }
  return window
}

/**
 * Returns the hosting window's size in points and subscribes to changes.
 * Inside a modal sheet or split pane, this still reports the window's dimensions.
 * The returned {@linkcode Size} retains its identity while dimensions are unchanged.
 * @throws When called outside a NitroUI window root.
 */
export function useWindowSize(): Readonly<Size> {
  const window = useWindowContext()
  const store = getWindowSizeStore(window)
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
