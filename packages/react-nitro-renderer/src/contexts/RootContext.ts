import { createContext } from 'react'
import type { ViewController } from '../specs/ViewController.nitro'
import type { Window } from '../specs/Window.nitro'

/** The native objects belonging to the current React rendering root. */
export const RootContext = createContext<{
  viewController: ViewController
  window: Window
} | undefined>(undefined)
