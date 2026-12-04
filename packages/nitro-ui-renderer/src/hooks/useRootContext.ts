import { useContext } from 'react'
import { RootContext } from '../contexts/RootContext'

/** Reads the view controller hosting the current NitroUI root. */
export function useRootContext() {
  const context = useContext(RootContext)
  if (context === undefined) {
    throw new Error('This hook must be used inside a NitroUI root created by renderRoot().')
  }
  return context
}
