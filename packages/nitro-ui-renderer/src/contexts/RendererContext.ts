import { createContext, type ReactNode, type ReactPortal } from 'react'
import type { ReactRoot } from '../types/ReactRoot'

/** Operations NitroUI components use on the renderer that owns their tree. */
export interface RendererContextValue {
  createPortal(children: ReactNode, container: ReactRoot, key: string): ReactPortal
  flushSync(update: () => void): void
  /** Runs native layout immediately for a keyboard keyframe. */
  flushLayout?(): void
  /** Observes completed renderer layout passes. */
  addLayoutListener?(listener: () => void): () => void
}

/**
 * The renderer owning the current React tree and its portals.
 * Test renderers provide their own value with `RootProviders` from `nitro-ui-renderer/testing`.
 */
export const RendererContext = createContext<RendererContextValue | undefined>(undefined)
