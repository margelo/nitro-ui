import { createContext } from 'react'
import type { Window } from '../specs/Window.nitro'

/** The native window hosting the current React rendering root. */
export const WindowContext = createContext<Window | undefined>(undefined)
