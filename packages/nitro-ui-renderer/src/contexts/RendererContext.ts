import { createContext } from 'react'
import type { createNitroRenderer } from '../NitroRendererHostConfig'

/** The renderer owning the current React tree and its portals. */
export const RendererContext = createContext<ReturnType<typeof createNitroRenderer> | undefined>(undefined)
