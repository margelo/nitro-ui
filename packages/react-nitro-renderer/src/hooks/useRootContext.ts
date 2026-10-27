import { useContext } from 'react'
import { RootContext } from '../contexts/RootContext'

/** Reads the native objects provided by the current React Nitro root. */
export function useRootContext() {
  const context = useContext(RootContext)
  if (context === undefined) {
    throw new Error('This hook must be used inside a React Nitro root created by renderRoot().')
  }
  return context
}
