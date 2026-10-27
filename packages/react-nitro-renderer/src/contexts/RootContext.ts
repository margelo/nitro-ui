import { createContext } from 'react'
import type { ViewController } from '../specs/ViewController.nitro'

/** The view controller hosting the current React rendering root. */
export const RootContext = createContext<ViewController | undefined>(undefined)
