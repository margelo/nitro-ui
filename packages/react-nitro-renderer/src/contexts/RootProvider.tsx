import { useMemo, type PropsWithChildren } from 'react'
import type { ViewController } from '../specs/ViewController.nitro'
import { RootContext } from './RootContext'

/** Resolves the root's window when React begins rendering its components. */
export function RootProvider({
  viewController,
  children,
}: PropsWithChildren<{ viewController: ViewController }>) {
  const context = useMemo(() => {
    const window = viewController.window
    if (window === undefined) {
      throw new Error('The root view controller must be attached to a window before React renders.')
    }
    return { viewController: viewController, window: window }
  }, [viewController])

  return <RootContext.Provider value={context}>{children}</RootContext.Provider>
}
