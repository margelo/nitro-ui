import type { Window } from '../specs/Window.nitro'
import { useRootContext } from './useRootContext'

/**
 * Returns the window containing the current React rendering root.
 * Reading its properties does not subscribe to changes.
 * @throws When called outside a root created by renderRoot().
 * @see {@linkcode Window}
 */
export function useWindow(): Window {
  const context = useRootContext()
  return context.window
}
