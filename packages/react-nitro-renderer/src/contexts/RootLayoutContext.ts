import { createContext } from 'react'

/** Requests layout from the renderer owning this React root. */
export const RootLayoutContext = createContext<(() => void) | undefined>(undefined)
